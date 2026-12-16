import { AppState, QuestKind, RepeatRule, Slot, UpsertQuestPayload } from "../types/quests";
import { dailyProgress } from "./progress";

export type Provider = "claude" | "chatgpt";

const MAX_URL_PROMPT = 1800;

const SCHEMA = `{
  "missions": [
    {
      "title": "short imperative, max 60 chars",
      "kind": "daily | side | weekly",
      "repeat": { "type": "daily" } | { "type": "weekdays", "days": [0-6, 0 = Monday] } | { "type": "interval", "every": N } | { "type": "monthly", "day": 1-31 },
      "slot": "morning | afternoon | evening | anytime",
      "dueDate": "YYYY-MM-DD (side only, optional)",
      "reminderTime": "HH:MM (optional)",
      "rarity": 3 | 4 | 5,
      "weight": "light | normal | heavy",
      "objectives": ["optional short steps"]
    }
  ]
}`;

export function buildBrainDumpPrompt(text: string, today: string): string {
  return `You are the mission handler for my daily-planner game. Turn my brain dump into missions.

Rules:
- "daily" = recurring routine or chore. Pick the repeat rule that fits (e.g. laundry twice a week, bills monthly).
- "side" = one-off task. Set dueDate when I mention a day; today is ${today}.
- "weekly" = a goal for this week.
- rarity: 3 = easy, 4 = takes effort, 5 = big or dreaded. weight: how much of the day it should count for.
- Add 2-5 objectives only for tasks with clear sub-steps.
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

Reply with ONLY a JSON code block: {"objectives": ["step 1", "step 2"]}`;
}

export function buildDebriefPrompt(state: AppState, now: Date): string {
  const p = dailyProgress(state, now);
  const done = state.quests.filter((q) => q.claimedAt && q.completedDay).map((q) => q.title);
  const open = state.quests.filter((q) => q.kind === "daily" && !q.claimedAt).map((q) => q.title);
  return `You're a gruff but warm mission handler in a crime-thriller game. Give me a 4-6 sentence end-of-day debrief on my real-life day. Celebrate what I did, call out what's left without guilt-tripping, and give one specific tip for tomorrow.

Stats: ${p.restDay ? "rest day" : `${p.percent}% of today's contract`}, streak ${state.profile.streakDays} days, level ${state.profile.level}.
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
  throw new Error("Couldn't find mission data in that reply. Copy the whole answer, including the code block.");
}

const KINDS: QuestKind[] = ["daily", "side", "weekly"];
const SLOTS: Slot[] = ["morning", "afternoon", "evening", "anytime"];
const WEIGHTS: Record<string, number> = { light: 10, normal: 20, heavy: 40 };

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

export function parseMissionsReply(reply: string, today = new Date().toISOString().slice(0, 10)): { missions: UpsertQuestPayload[]; skipped: number } {
  const data = extractJson(reply);
  const list: unknown[] = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as { missions?: unknown }).missions)
      ? (data as { missions: unknown[] }).missions
      : [];
  const missions: UpsertQuestPayload[] = [];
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
    const kind = KINDS.includes(m.kind as QuestKind) ? (m.kind as QuestKind) : "side";
    const rarity = Math.min(5, Math.max(3, Math.round(Number(m.rarity) || 3)));
    missions.push({
      id: null,
      title,
      description: typeof m.description === "string" ? m.description.slice(0, 200) : "",
      kind,
      campaignId: null,
      realm: "personal",
      rarity,
      activityPoints: WEIGHTS[String(m.weight)] ?? (kind === "weekly" ? 150 : 20),
      targetCount: 1,
      subObjectives: Array.isArray(m.objectives) ? m.objectives.filter((o): o is string => typeof o === "string" && o.trim() !== "").map((o) => o.trim().slice(0, 80)).slice(0, 10) : [],
      focusMinutes: 25,
      dueDate: kind === "side" && isDate(m.dueDate) ? m.dueDate : null,
      repeat: kind === "daily" ? asRepeat(m.repeat, today) : null,
      slot: SLOTS.includes(m.slot as Slot) ? (m.slot as Slot) : "anytime",
      reminderTime: isTime(m.reminderTime) ? m.reminderTime.padStart(5, "0") : null,
    });
  }
  return { missions, skipped };
}

export function parseObjectivesReply(reply: string): string[] {
  try {
    const data = extractJson(reply);
    const list = Array.isArray(data) ? data : (data as { objectives?: unknown })?.objectives;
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
