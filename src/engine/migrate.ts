import { AppSettings, AppState, ListColor, Note, Repeat, Task, TaskList } from "../types/quests";
import { cycleDay, parseDay, toDayString } from "./dates";
import { defaultLive, defaultPlanner, defaultSettings, newId } from "./seed";

type TaskKind = "routine" | "todo" | "weekly";
type Weight = 1 | 2 | 3;
type ChecklistItem = { id: string; title: string; done: boolean };

type Loose = Record<string, any>;

const KIND_FROM_V3: Record<string, TaskKind> = { daily: "routine", weekly: "weekly", story: "todo", side: "todo" };

function weightFromPoints(points: unknown): Weight {
  const n = Number(points);
  if (!Number.isFinite(n)) return 2;
  return n <= 10 ? 1 : n >= 40 ? 3 : 2;
}

function migrateV3Task(q: Loose, resetHour: number, today: string): Loose {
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

function fromV3(s: Loose, now: Date): Loose {
  const { equippedTheme: _t, ...rest } = s.settings ?? {};
  const settings = { ...defaultSettings(true), ...rest, theme: "system" as const };
  const resetHour = settings.dailyResetHour;
  const today = cycleDay(now, resetHour);
  const p = s.profile ?? {};
  const projects: Loose[] = (Array.isArray(s.campaigns) ? s.campaigns : []).map((c: Loose) => ({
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
    },
    settings,
    lastDailyCycle: s.lastDailyCycle ?? today,
    lastWeeklyCycle: s.lastWeeklyCycle ?? today,
    tasks: s.quests.map((q: Loose) => migrateV3Task(q, resetHour, today)),
    projects,
  };
}

const LIST_COLOR_CYCLE: ListColor[] = ["blue", "orange", "green", "purple", "teal", "pink", "indigo", "red"];

/** Most recent day on or before `today` whose day-of-month is `dom` (clamped to month length). */
function monthlyAnchor(today: string, dom: number): string {
  const d = parseDay(today);
  const clamp = (y: number, m: number) => Math.min(Math.max(1, dom), new Date(y, m + 1, 0).getDate());
  let y = d.getFullYear();
  let m = d.getMonth();
  if (d.getDate() < clamp(y, m)) {
    m -= 1;
    if (m < 0) (m = 11), (y -= 1);
  }
  return toDayString(new Date(y, m, clamp(y, m), 12));
}

/** v4 and older to the v5 shape (score fields and task notes text still present; toV6 removes them). */
function fromV4(s: Loose, now: Date): Loose {
  const settingsIn = { ...defaultSettings(true), ...(s.settings ?? {}) } as Loose;
  const today = cycleDay(now, settingsIn.dailyResetHour ?? 4);
  const anchor: string = typeof s.lastDailyCycle === "string" && s.lastDailyCycle < today ? s.lastDailyCycle : today;
  const nowIso = now.toISOString();
  const lists: TaskList[] = (Array.isArray(s.projects) ? s.projects : [])
    .filter((p: Loose) => !p.archived)
    .map((p: Loose, i: number) => ({
      id: String(p.id), name: String(p.title ?? "List"), color: LIST_COLOR_CYCLE[i % LIST_COLOR_CYCLE.length],
      icon: "list" as const, createdAt: p.createdAt ?? nowIso,
    }));
  let routineList: TaskList | null = null;
  const routineListId = () => {
    if (!routineList) {
      routineList = { id: newId("l"), name: "Routine", color: "purple", icon: "repeat", createdAt: nowIso };
      lists.push(routineList);
    }
    return routineList.id;
  };
  const tasks: Loose[] = (s.tasks as Loose[]).map((t) => {
    const kind: TaskKind = t.kind ?? "todo";
    let repeat: Repeat | null = null;
    let date: string | null = t.dueDate ?? null;
    if (kind === "weekly") {
      repeat = { every: 1, unit: "week", weekdays: [settingsIn.weeklyResetWeekday ?? 0] };
      date = anchor;
    } else if (kind === "routine") {
      const r = t.repeat ?? { type: "daily" };
      date = anchor;
      if (r.type === "weekdays") repeat = { every: 1, unit: "week", weekdays: [...(r.days ?? [])].sort() };
      else if (r.type === "interval") (repeat = { every: Math.max(1, r.every ?? 1), unit: "day", weekdays: [] }), (date = r.anchor ?? anchor);
      else if (r.type === "monthly") (repeat = { every: 1, unit: "month", weekdays: [] }), (date = monthlyAnchor(anchor, r.day ?? 1));
      else repeat = { every: 1, unit: "day", weekdays: [] };
    }
    const projectId = t.projectId && lists.some((l) => l.id === t.projectId) ? String(t.projectId) : null;
    return {
      id: String(t.id),
      title: String(t.title ?? "Task"),
      notes: t.notes ?? "",
      listId: projectId ?? (kind !== "todo" ? routineListId() : null),
      date,
      time: t.reminderTime ?? null,
      repeat,
      subtasks: (Array.isArray(t.checklist) ? t.checklist : []).map((c: Loose) => ({ id: String(c.id), title: String(c.title ?? ""), done: !!c.done })),
      completedDay: t.completedAt ? t.completedDay ?? today : null,
      completedAt: t.completedAt ?? null,
      createdAt: t.createdAt ?? nowIso,
    };
  });
  const p = s.profile ?? {};
  const d = defaultSettings(true);
  return {
    schemaVersion: 5,
    profile: {
      name: p.name ?? "",
    },
    settings: {
      dailyResetHour: settingsIn.dailyResetHour ?? d.dailyResetHour,
      weekStart: settingsIn.weekStart ?? settingsIn.weeklyResetWeekday ?? d.weekStart,
      theme: settingsIn.theme ?? d.theme,
      palette: settingsIn.palette ?? d.palette,
      systemColors: settingsIn.systemColors ?? d.systemColors,
      dailyCapsuleEnabled: settingsIn.dailyCapsuleEnabled ?? d.dailyCapsuleEnabled,
      islandEnabled: settingsIn.islandEnabled ?? d.islandEnabled,
      islandAlerts: settingsIn.islandAlerts ?? d.islandAlerts,
      islandHideFullscreen: settingsIn.islandHideFullscreen ?? d.islandHideFullscreen,
      islandHideWhenDone: settingsIn.islandHideWhenDone ?? d.islandHideWhenDone,
      islandStyle: settingsIn.islandStyle,
      briefEnabled: settingsIn.briefEnabled ?? d.briefEnabled,
      briefTime: settingsIn.briefTime ?? d.briefTime,
      checkEnabled: settingsIn.checkEnabled ?? d.checkEnabled,
      checkTime: settingsIn.checkTime ?? d.checkTime,
      remindersEnabled: settingsIn.remindersEnabled ?? d.remindersEnabled,
      eodWarningEnabled: settingsIn.eodWarningEnabled ?? d.eodWarningEnabled,
      eodWarningHours: settingsIn.eodWarningHours ?? d.eodWarningHours,
      soundsEnabled: settingsIn.soundsEnabled ?? d.soundsEnabled,
      hapticsEnabled: settingsIn.hapticsEnabled ?? d.hapticsEnabled,
      onboarded: settingsIn.onboarded ?? true,
      planner: defaultPlanner(),
      plannerCard: "show",
    },
    lastDailyCycle: s.lastDailyCycle ?? today,
    tasks,
    lists,
    disruptions: [],
  };
}

/** Bring any saved shape (Rust v1, browser v2/v3, v4, v5, v6) to schema 6. */
export function migrate(raw: unknown, now: Date): AppState {
  return toV6(withPlanner(migrateShape(raw, now)));
}

/**
 * 2.0: no scorekeeping (streak, shields, totals, percent history), task notes text becomes linked notes,
 * and the new fields (haunt, log, keepFinishedDays) get defaults. A v6 save only has missing fields filled.
 */
function toV6(s: Loose): AppState {
  const notes: Note[] = Array.isArray(s.notes) ? s.notes : [];
  const tasks: Task[] = (s.tasks as Loose[]).map((t) => {
    const { notes: text, ...rest } = t;
    const noteIds: string[] = Array.isArray(t.noteIds) ? t.noteIds : [];
    if (typeof text === "string" && text.trim()) {
      const at = t.createdAt ?? new Date(0).toISOString();
      const note: Note = { id: newId("n"), title: String(t.title ?? "Note"), body: text.trim(), createdAt: at, updatedAt: at };
      notes.push(note);
      noteIds.push(note.id);
    }
    return { ...rest, noteIds, haunt: t.haunt ?? null } as Task;
  });
  const { history: _h, ...state } = s;
  const settings = { ...state.settings };
  if (!("keepFinishedDays" in settings)) settings.keepFinishedDays = defaultSettings(true).keepFinishedDays;
  settings.live = { ...defaultLive(), ...(settings.live ?? {}) };
  // 2.1: the top pill is gone. Pill users get the Live Update only; bubble users keep the bubble.
  // Saves older than 2.0 never stored a style: their island was the pill.
  if ("islandStyle" in settings || s.schemaVersion !== 6) {
    if (settings.islandStyle !== "bubble") settings.islandEnabled = false;
    delete settings.islandStyle;
  }
  return {
    ...state,
    schemaVersion: 6,
    profile: { name: String(s.profile?.name ?? "") },
    settings,
    tasks,
    notes,
    log: Array.isArray(s.log) ? s.log : [],
    focus: s.focus && typeof s.focus === "object" ? s.focus : null,
  } as AppState;
}

/** Planner settings and disruptions arrived in 1.7.0: fill them in, keeping any partial values. */
function withoutPlannerCard(s: AppSettings): AppSettings {
  const { plannerCard: _, ...rest } = s;
  return rest as AppSettings;
}

function withPlanner(state: Loose): Loose {
  const p = (state.settings as Loose).planner ?? {};
  const d = defaultPlanner();
  return {
    ...state,
    settings: {
      ...state.settings,
      planner: { ...d, ...p, alarm: { ...d.alarm, ...(p.alarm ?? {}) } },
      plannerCard: (state.settings as Loose).plannerCard ?? (p.enabled ? "done" : "show"),
    },
    disruptions: Array.isArray((state as Loose).disruptions) ? state.disruptions : [],
  };
}

function migrateShape(raw: unknown, now: Date): Loose {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Save data is not valid");
  const s = raw as Loose;
  if (s.schemaVersion === 6 || s.schemaVersion === 5) {
    if (!s.profile || !Array.isArray(s.tasks)) throw new Error("Save data is missing required fields");
    return {
      ...s,
      // No default for plannerCard here: withPlanner decides it for saves from before 1.9.0.
      settings: { ...withoutPlannerCard(defaultSettings(true)), ...s.settings },
      lists: Array.isArray(s.lists) ? s.lists : [],
    };
  }
  if (s.schemaVersion === 4) {
    if (!s.profile || !Array.isArray(s.tasks)) throw new Error("Save data is missing required fields");
    return fromV4(s, now);
  }
  if (!s.profile || !Array.isArray(s.quests)) throw new Error("Save data is missing required fields");
  return fromV4(fromV3(s, now), now);
}
