import { AppState, RepeatRule, Slot, TaskKind, UpsertTaskPayload, Weight } from "../types/quests";
import { cycleDay } from "./dates";
import { dailyProgress, todayPool } from "./progress";

export type Provider = "claude" | "chatgpt";

const MAX_URL_PROMPT = 1800;

const SCHEMA = `{
  "tasks": [
    {
      "title": "short imperative, max 60 chars",
      "kind": "routine | todo | weekly",
      "repeat": { "type": "daily" } | { "type": "weekdays", "days": [0-6, 0 = Monday] } | { "type": "interval", "every": N } | { "type": "monthly", "day": 1-31 },
      "slot": "morning | afternoon | evening | anytime",
      "dueDate": "YYYY-MM-DD (todo only, optional)",
      "reminderTime": "HH:MM (optional)",
      "weight": "light | normal | heavy",
      "checklist": ["optional short steps"]
    }
  ]
}`;

export function buildBrainDumpPrompt(text: string, today: string): string {
  return `Turn my brain dump into tasks for my to-do app.

Rules:
- "routine" = a recurring habit or chore. Pick the repeat rule that fits (e.g. laundry twice a week, bills monthly).
- "todo" = a one-off task. Set dueDate when I mention a day; today is ${today}.
- "weekly" = something to get done once this week.
- weight: how much of the day it should count for (light, normal or heavy).
- Add 2-5 checklist steps only for tasks with clear sub-steps.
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

Reply with ONLY a JSON code block: {"checklist": ["step 1", "step 2"]}`;
}

export function buildDebriefPrompt(state: AppState, now: Date): string {
  const p = dailyProgress(state, now);
  const day = cycleDay(now, state.settings.dailyResetHour);
  const done = state.tasks.filter((t) => t.completedAt && t.completedDay === day).map((t) => t.title);
  const open = todayPool(state, now).filter((t) => !t.completedAt).map((t) => t.title);
  return `Give me a short end-of-day review of my day in 4-6 plain sentences. Note what I got done, name what's left without guilt-tripping, and give one specific tip for tomorrow.

Stats: ${p.restDay ? "rest day" : `${p.percent}% of today's tasks done`}, streak ${state.profile.streakDays} days.
Done today: ${done.length ? done.join("; ") : "nothing yet"}.
Still open: ${open.length ? open.join("; ") : "nothing"}.`;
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

const KIND_ALIASES: Record<string, TaskKind> = {
  routine: "routine", daily: "routine", todo: "todo", side: "todo", weekly: "weekly",
};
const SLOTS: Slot[] = ["morning", "afternoon", "evening", "anytime"];
const WEIGHTS: Record<string, Weight> = { light: 1, normal: 2, heavy: 3 };

function asRepeat(r: unknown, today: string): RepeatRule {
  if (!r || typeof r !== "object") return { type: "daily" };
  const o = r as Record<string, unknown>;
  switch (o.type) {
    case "weekdays": {
      const days = Array.isArray(o.days)
        ? [...new Set(o.days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort()
        : [];
      return days.length ? { type: "weekdays", days } : { type: "daily" };
    }
    case "interval": {
      const every = Number(o.every);
      return Number.isFinite(every) && every >= 2 ? { type: "interval", every: Math.min(60, Math.round(every)), anchor: today } : { type: "daily" };
    }
    case "monthly": {
      const day = Number(o.day);
      return Number.isInteger(day) && day >= 1 && day <= 31 ? { type: "monthly", day } : { type: "daily" };
    }
    default:
      return { type: "daily" };
  }
}

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const isTime = (v: unknown): v is string => typeof v === "string" && /^([01]?\d|2[0-3]):[0-5]\d$/.test(v);

const strings = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.filter((o): o is string => typeof o === "string" && o.trim() !== "").map((o) => o.trim().slice(0, 80)).slice(0, 10)
    : [];

export function parseTasksReply(reply: string, today = new Date().toISOString().slice(0, 10)): { tasks: UpsertTaskPayload[]; skipped: number } {
  const data = extractJson(reply);
  const obj = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const list: unknown[] = Array.isArray(data)
    ? data
    : Array.isArray(obj.tasks)
      ? obj.tasks
      : Array.isArray(obj.missions)
        ? obj.missions
        : [];
  const tasks: UpsertTaskPayload[] = [];
  let skipped = 0;
  for (const raw of list) {
    if (!raw || typeof raw !== "object") {
      skipped++;
      continue;
    }
    const m = raw as Record<string, unknown>;
    const title = typeof m.title === "string" ? m.title.trim().slice(0, 80) : "";
    if (!title) {
      skipped++;
      continue;
    }
    const kind = KIND_ALIASES[String(m.kind)] ?? "todo";
    tasks.push({
      id: null,
      title,
      notes: typeof m.notes === "string" ? m.notes.slice(0, 200) : typeof m.description === "string" ? m.description.slice(0, 200) : "",
      kind,
      projectId: null,
      weight: WEIGHTS[String(m.weight)] ?? 2,
      targetCount: 1,
      checklist: strings(m.checklist).length ? strings(m.checklist) : strings(m.objectives),
      focusMinutes: 25,
      dueDate: kind === "todo" && isDate(m.dueDate) ? m.dueDate : null,
      repeat: kind === "routine" ? asRepeat(m.repeat, today) : null,
      slot: SLOTS.includes(m.slot as Slot) ? (m.slot as Slot) : "anytime",
      reminderTime: isTime(m.reminderTime) ? m.reminderTime.padStart(5, "0") : null,
    });
  }
  return { tasks, skipped };
}

export function parseObjectivesReply(reply: string): string[] {
  try {
    const data = extractJson(reply);
    const o = data as { checklist?: unknown; objectives?: unknown } | null;
    const list = Array.isArray(data) ? data : o?.checklist ?? o?.objectives;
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
