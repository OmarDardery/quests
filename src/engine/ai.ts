import { AppState, Repeat, RepeatUnit, UpsertTaskPayload } from "../types/quests";

/** AI apps Quests can hand a brain dump to (Android package names). */
export const AI_APPS = [
  { id: "claude", name: "Claude", pkg: "com.anthropic.claude" },
  { id: "chatgpt", name: "ChatGPT", pkg: "com.openai.chatgpt" },
  { id: "gemini", name: "Gemini", pkg: "com.google.android.apps.bard" },
] as const;

const SCHEMA = `{
  "tasks": [
    {
      "title": "short, action-first, max 60 chars",
      "list": "one of my lists, or null",
      "date": "YYYY-MM-DD or null (for repeats: the first day)",
      "time": "HH:MM or null",
      "repeat": null | { "every": 1, "unit": "day | week | month | year", "weekdays": [0-6, 0 = Monday, only for week] },
      "subtasks": ["optional short steps"]
    }
  ]
}`;

const RULES = `- Set a date (YYYY-MM-DD) when a day is mentioned; work it out from today's date.
- Use repeat for anything recurring (e.g. laundry every Wed and Sat = every 1 week, weekdays [2, 5]; bills = every 1 month).
- Add 2-5 subtasks only for tasks with clear steps.
- Keep titles short and action-first.`;

/** Instructions for a ChatGPT custom GPT or a Gemini Gem: brain dump in the AI app, share the reply to Quests. */
export const AI_INSTRUCTIONS = `You turn my brain dumps into tasks for my to-do app, Quests.

When I send a list of things on my mind, reply with ONLY a JSON code block in exactly this shape:
${SCHEMA}

Rules:
${RULES}
- If I mention a list (like Home or Work), put it in "list"; otherwise null.

After the code block, add one line: "Share this reply → Add to Quests".`;

/** A Claude skill (SKILL.md) with the same instructions. */
export const SKILL_MD = `---
name: quests-brain-dump
description: Turns a brain dump (chores, errands, goals, plans) into tasks for the Quests to-do app as a JSON block the user shares back to Quests. Use when the user brain dumps things to do, or mentions Quests.
---

# Quests brain dump

${AI_INSTRUCTIONS}
`;

/** True when shared text is an AI reply with tasks in it (not just text that mentions "tasks"). */
export function looksLikeTasks(text: string): boolean {
  try {
    const data = extractJson(text);
    const list = Array.isArray(data) ? data : (data as { tasks?: unknown } | null)?.tasks;
    return Array.isArray(list) && list.some((t) => !!t && typeof t === "object" && typeof (t as { title?: unknown }).title === "string");
  } catch {
    return false;
  }
}

export function buildBrainDumpPrompt(text: string, today: string, state?: Pick<AppState, "lists">): string {
  const lists = state?.lists.map((l) => l.name) ?? [];
  return `Turn my brain dump into tasks for my to-do app.

Rules:
- Today is ${today}.
${RULES}
- ${lists.length ? `Put each task in one of my lists: ${lists.join(", ")}.` : "Leave list null."}

Reply with ONLY a JSON code block in exactly this shape:
${SCHEMA}

My brain dump:
"""
${text.trim()}
"""`;
}

/** Pull the first JSON object/array out of a chat reply, tolerating fences, prose and trailing commas. */
function extractJson(reply: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(reply);
  const candidates: string[] = [];
  if (fenced) candidates.push(fenced[1]);
  const firstObj = reply.search(/[[{]/);
  if (firstObj >= 0) {
    const open = reply[firstObj];
    const close = open === "{" ? "}" : "]";
    const last = reply.lastIndexOf(close);
    if (last > firstObj) candidates.push(reply.slice(firstObj, last + 1));
  }
  for (const c of candidates) {
    const cleaned = c.trim().replace(/,\s*([}\]])/g, "$1").replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
    try {
      return JSON.parse(cleaned);
    } catch {
      // try the next candidate
    }
  }
  throw new Error("Couldn't find task data in that reply. Copy the whole answer, including the code block.");
}

const UNITS: RepeatUnit[] = ["day", "week", "month", "year"];

function asRepeat(r: unknown): Repeat | null {
  if (!r || typeof r !== "object") return null;
  const o = r as Record<string, unknown>;
  const unit = UNITS.includes(o.unit as RepeatUnit) ? (o.unit as RepeatUnit) : null;
  if (!unit) return null;
  const every = Number(o.every);
  const weekdays = Array.isArray(o.weekdays)
    ? [...new Set(o.weekdays.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort()
    : [];
  return { every: Number.isFinite(every) && every >= 1 ? Math.min(99, Math.round(every)) : 1, unit, weekdays: unit === "week" ? weekdays : [] };
}

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const isTime = (v: unknown): v is string => typeof v === "string" && /^([01]?\d|2[0-3]):[0-5]\d$/.test(v);

const strings = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.filter((o): o is string => typeof o === "string" && o.trim() !== "").map((o) => o.trim().slice(0, 80)).slice(0, 10)
    : [];

export function parseTasksReply(
  reply: string,
  today = new Date().toISOString().slice(0, 10),
  state?: Pick<AppState, "lists">,
): { tasks: UpsertTaskPayload[]; skipped: number } {
  const data = extractJson(reply);
  const obj = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const list: unknown[] = Array.isArray(data) ? data : Array.isArray(obj.tasks) ? obj.tasks : [];
  const lists = state?.lists ?? [];
  const tasks: UpsertTaskPayload[] = [];
  let skipped = 0;
  for (const raw of list) {
    const m = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
    const title = m && typeof m.title === "string" ? m.title.trim().slice(0, 80) : "";
    if (!m || !title) {
      skipped++;
      continue;
    }
    const repeat = asRepeat(m.repeat);
    const listName = typeof m.list === "string" ? m.list.trim().toLowerCase() : "";
    const date = isDate(m.date) ? m.date : isDate(m.dueDate) ? m.dueDate : null;
    const notes = typeof m.notes === "string" ? m.notes.trim().slice(0, 2000) : "";
    tasks.push({
      id: null,
      title,
      ...(notes ? { newNote: { title, body: notes } } : {}),
      listId: lists.find((l) => l.name.toLowerCase() === listName)?.id ?? null,
      date: repeat ? date ?? today : date,
      time: isTime(m.time) ? m.time.padStart(5, "0") : null,
      repeat,
      subtasks: strings(m.subtasks).length ? strings(m.subtasks) : strings(m.checklist),
    });
  }
  return { tasks, skipped };
}
