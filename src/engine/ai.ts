import { AppState, Repeat, RepeatUnit, UpsertTaskPayload } from "../types/quests";

export type Provider = "claude" | "chatgpt";

const MAX_URL_PROMPT = 1800;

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

export function buildBrainDumpPrompt(text: string, today: string, state?: Pick<AppState, "lists">): string {
  const lists = state?.lists.map((l) => l.name) ?? [];
  return `Turn my brain dump into tasks for my to-do app.

Rules:
- Today is ${today}. Set a date when I mention a day.
- Use repeat for anything recurring (e.g. laundry every Wed and Sat = every 1 week, weekdays [2, 5]; bills = every 1 month).
- ${lists.length ? `Put each task in one of my lists: ${lists.join(", ")}.` : "Leave list null."}
- Add 2-5 subtasks only for tasks with clear steps.
- Keep titles short and action-first.

Reply with ONLY a JSON code block in exactly this shape:
${SCHEMA}

My brain dump:
"""
${text.trim()}
"""`;
}

export function buildBreakdownPrompt(title: string, notes: string): string {
  return `Break this task into 3-7 short, concrete steps I can check off. Each step under 60 characters, action-first.

Task: ${title.trim()}${notes.trim() ? `\nContext: ${notes.trim()}` : ""}

Reply with ONLY a JSON code block: {"subtasks": ["step 1", "step 2"]}`;
}

export function providerUrl(provider: Provider, prompt: string): string | null {
  const q = encodeURIComponent(prompt);
  if (q.length > MAX_URL_PROMPT) return null;
  return provider === "claude" ? `https://claude.ai/new?q=${q}` : `https://chatgpt.com/?q=${q}`;
}

export const PROVIDER_HOME: Record<Provider, string> = {
  claude: "https://claude.ai/new",
  chatgpt: "https://chatgpt.com/",
};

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
    tasks.push({
      id: null,
      title,
      notes: typeof m.notes === "string" ? m.notes.slice(0, 200) : "",
      listId: lists.find((l) => l.name.toLowerCase() === listName)?.id ?? null,
      date: repeat ? date ?? today : date,
      time: isTime(m.time) ? m.time.padStart(5, "0") : null,
      repeat,
      subtasks: strings(m.subtasks).length ? strings(m.subtasks) : strings(m.checklist),
    });
  }
  return { tasks, skipped };
}

export function parseObjectivesReply(reply: string): string[] {
  try {
    const data = extractJson(reply);
    const o = data as { subtasks?: unknown; checklist?: unknown } | null;
    const list = Array.isArray(data) ? data : o?.subtasks ?? o?.checklist;
    if (Array.isArray(list)) {
      const out = list.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => x.trim().slice(0, 80));
      if (out.length) return out.slice(0, 12);
    }
  } catch {
    // fall through to line parsing
  }
  return reply
    .split("\n")
    .map((l) => /^\s*(?:[-*•]|\d+[.)])\s+(.+)$/.exec(l)?.[1]?.trim())
    .filter((x): x is string => !!x)
    .map((x) => x.slice(0, 80))
    .slice(0, 12);
}
