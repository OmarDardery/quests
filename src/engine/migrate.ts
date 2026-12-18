import { AppState, ChecklistItem, Project, Task, TaskKind, Weight } from "../types/quests";
import { cycleDay } from "./dates";
import { MAX_SHIELDS, defaultSettings } from "./seed";

type Loose = Record<string, any>;

const KIND_FROM_V3: Record<string, TaskKind> = { daily: "routine", weekly: "weekly", story: "todo", side: "todo" };

function weightFromPoints(points: unknown): Weight {
  const n = Number(points);
  if (!Number.isFinite(n)) return 2;
  return n <= 10 ? 1 : n >= 40 ? 3 : 2;
}

function migrateV3Task(q: Loose, resetHour: number, today: string): Task {
  const kind = KIND_FROM_V3[q.kind] ?? "todo";
  const done = q.claimedAt ?? q.completedAt ?? null;
  let completedDay: string | null = q.completedDay ?? null;
  if (done && !completedDay) {
    const at = new Date(done);
    completedDay = Number.isNaN(at.getTime()) ? today : cycleDay(at, resetHour);
  }
  const checklist: ChecklistItem[] = Array.isArray(q.subObjectives)
    ? q.subObjectives.map((o: Loose) => ({ id: String(o.id), title: String(o.title ?? ""), done: !!o.completed }))
    : [];
  return {
    id: String(q.id),
    title: q.title ?? "Task",
    notes: q.description ?? "",
    kind,
    projectId: q.kind === "story" ? q.campaignId ?? null : null,
    weight: kind === "weekly" ? 2 : weightFromPoints(q.activityPoints),
    targetCount: q.targetCount ?? 1,
    currentCount: q.currentCount ?? 0,
    checklist,
    focusMinutes: q.focusMinutes ?? 25,
    dueDate: q.kind === "side" ? q.dueDate ?? null : null,
    repeat: kind === "routine" ? q.repeat ?? { type: "daily" } : null,
    slot: q.slot ?? "anytime",
    reminderTime: q.reminderTime ?? null,
    completedDay: done ? completedDay : null,
    completedAt: done,
    createdAt: q.createdAt ?? new Date(0).toISOString(),
  };
}

function fromV3(s: Loose, now: Date): AppState {
  const { equippedTheme: _t, ...rest } = s.settings ?? {};
  const settings = { ...defaultSettings(true), ...rest, theme: "system" as const };
  const resetHour = settings.dailyResetHour;
  const today = cycleDay(now, resetHour);
  const p = s.profile ?? {};
  const projects: Project[] = (Array.isArray(s.campaigns) ? s.campaigns : []).map((c: Loose) => ({
    id: String(c.id),
    title: c.title ?? "Project",
    notes: c.subtitle ?? "",
    archived: !!c.archived,
    createdAt: c.createdAt ?? new Date(0).toISOString(),
  }));
  return {
    schemaVersion: 4,
    profile: {
      name: p.commanderName ?? "",
      streakDays: p.streakDays ?? 0,
      bestStreak: p.bestStreak ?? 0,
      streakShields: Math.min(MAX_SHIELDS, p.streakShields ?? 2),
      totalDone: p.totalQuestsCompleted ?? 0,
      totalFocusMinutes: p.totalFocusMinutes ?? 0,
    },
    settings,
    lastDailyCycle: s.lastDailyCycle ?? today,
    lastWeeklyCycle: s.lastWeeklyCycle ?? today,
    tasks: s.quests.map((q: Loose) => migrateV3Task(q, resetHour, today)),
    projects,
    history: (Array.isArray(s.history) ? s.history : []).map((h: Loose) => ({
      cycleDate: h.cycleDate,
      percent: h.activityPoints ?? 0,
      tasksDone: h.questsCompleted ?? 0,
      focusMinutes: h.focusMinutes ?? 0,
    })),
  };
}

/** Bring any saved shape (Rust v1, browser v2/v3, v4) to schema 4. */
export function migrate(raw: unknown, now: Date): AppState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Save data is not valid");
  const s = raw as Loose;
  if (s.schemaVersion === 4) {
    if (!s.profile || !Array.isArray(s.tasks)) throw new Error("Save data is missing required fields");
    return {
      ...(s as AppState),
      settings: { ...defaultSettings(true), ...s.settings },
      projects: Array.isArray(s.projects) ? s.projects : [],
      history: Array.isArray(s.history) ? s.history : [],
    };
  }
  if (!s.profile || !Array.isArray(s.quests)) throw new Error("Save data is missing required fields");
  return fromV3(s, now);
}
