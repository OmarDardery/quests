import { AppSettings, AppState, DisruptionKind, QueuedAction, Task, UpsertListPayload, UpsertTaskPayload } from "../types/quests";
import { addDays, cycleDay, dayOfWeekMon0 } from "./dates";
import { isDoneOn, isRepeating, progressFor } from "./progress";
import { clockOf } from "./planner";
import { applyRollover } from "./rollover";
import { newId, ROUTINE_TEMPLATES } from "./seed";
import { looksLikeTasks, parseTasksReply } from "./ai";
import { parseQuick } from "./quickParse";
import { addNote } from "./notes";
import { canHaunt } from "./haunt";
import { endFocusFor, followStep } from "./focus";

export type AppEvent = "done" | "day-cleared";

export interface ActionResult {
  state: AppState;
  events: AppEvent[];
}

const clone = (s: AppState): AppState => structuredClone(s);
const result = (state: AppState, events: AppEvent[] = []): ActionResult => ({ state, events });
const todayOf = (state: AppState, now: Date) => cycleDay(now, state.settings.dailyResetHour);

function findTask(state: AppState, id: string): Task {
  const t = state.tasks.find((x) => x.id === id);
  if (!t) throw new Error("Task not found");
  return t;
}

/** Marks a task done for `day` (mutates s). */
function markDone(s: AppState, now: Date, t: Task, day: string): ActionResult {
  const before = progressFor(s, day);
  t.subtasks.forEach((c) => (c.done = true));
  t.completedAt = now.toISOString();
  t.completedDay = day;
  s.log.push({ day, taskId: t.id, title: t.title, listId: t.listId, at: t.completedAt });
  const after = progressFor(s, day);
  const events: AppEvent[] = ["done"];
  if (!after.restDay && before.percent < 100 && after.percent >= 100) events.push("day-cleared");
  return result(s, events);
}

export function completeTask(state: AppState, now: Date, id: string): ActionResult {
  const s = clone(state);
  const t = findTask(s, id);
  const day = todayOf(s, now);
  if (isDoneOn(t, day) || (!isRepeating(t) && t.completedAt)) throw new Error("Task is already done");
  endFocusFor(s, t.id);
  return markDone(s, now, t, day);
}

export function uncompleteTask(state: AppState, _now: Date, id: string): ActionResult {
  const s = clone(state);
  const t = findTask(s, id);
  if (!t.completedAt) return result(s);
  s.log = s.log.filter((e) => !(e.taskId === t.id && e.day === t.completedDay));
  t.completedAt = null;
  t.completedDay = null;
  t.subtasks.forEach((c) => (c.done = false));
  return result(s);
}

export function toggleSubtask(state: AppState, now: Date, taskId: string, itemId: string): ActionResult {
  const s = clone(state);
  const t = findTask(s, taskId);
  const item = t.subtasks.find((c) => c.id === itemId);
  if (!item) throw new Error("Subtask not found");
  item.done = !item.done;
  followStep(s, now.getTime(), taskId, itemId);
  const day = todayOf(s, now);
  const open = isRepeating(t) ? !isDoneOn(t, day) : t.completedAt === null;
  if (open && t.subtasks.every((c) => c.done)) return markDone(s, now, t, day);
  return result(s);
}

export const validTime = (v: string | null) => (v && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null);

export function upsertTask(state: AppState, now: Date, p: UpsertTaskPayload): ActionResult {
  const s = clone(state);
  const title = p.title.trim();
  if (!title) throw new Error("Give the task a name");
  const existing = p.id ? s.tasks.find((t) => t.id === p.id) : undefined;
  const subtasks = p.subtasks
    .map((x, at) => ({ title: x.trim(), minutes: p.stepMinutes?.[at] }))
    .filter((x) => x.title)
    .map(({ title: t, minutes }, i) => {
      const prev = existing?.subtasks.find((c, j) => c.title === t && j === i) ?? existing?.subtasks.find((c) => c.title === t);
      const item = prev ? { ...prev } : { id: newId("c"), title: t, done: false };
      if (minutes === null) delete item.minutes;
      else if (minutes !== undefined) item.minutes = Math.max(1, Math.min(240, Math.round(minutes)));
      return item;
    });
  const repeat = p.repeat
    ? {
        every: Math.max(1, Math.min(999, Math.round(p.repeat.every) || 1)),
        unit: p.repeat.unit,
        weekdays: p.repeat.unit === "week" ? [...new Set(p.repeat.weekdays)].filter((d) => d >= 0 && d <= 6).sort() : [],
      }
    : null;
  const listId = p.listId && s.lists.some((l) => l.id === p.listId) ? p.listId : null;
  const t: Task = {
    id: existing?.id ?? newId("t"),
    title,
    noteIds: (p.noteIds ?? existing?.noteIds ?? []).filter((n) => s.notes.some((x) => x.id === n)),
    haunt: null,
    listId,
    date: repeat ? p.date ?? todayOf(s, now) : p.date,
    time: validTime(p.time),
    repeat,
    subtasks,
    completedDay: existing?.completedDay ?? null,
    completedAt: existing?.completedAt ?? null,
    createdAt: existing?.createdAt ?? now.toISOString(),
  };
  // Haunt: only undated one-offs; "since" stays put across edits.
  const want = p.haunt === undefined ? existing?.haunt ?? null : p.haunt;
  t.haunt = want && canHaunt(t) ? { since: existing?.haunt?.since ?? todayOf(s, now), nudge: validTime(want.nudge) } : null;
  if (p.newNote) t.noteIds.push(addNote(s, now, p.newNote.title, p.newNote.body).id);
  const focus = p.focus === undefined ? existing?.focus : p.focus;
  if (focus !== undefined) t.focus = focus && { minutes: Math.max(1, Math.min(240, Math.round(focus.minutes))), mode: focus.mode };
  if (existing) Object.assign(existing, t);
  else s.tasks.push(t);
  return result(s);
}

export function deleteTask(state: AppState, _now: Date, id: string): ActionResult {
  const s = clone(state);
  s.tasks = s.tasks.filter((t) => t.id !== id);
  endFocusFor(s, id);
  return result(s);
}

export function upsertList(state: AppState, now: Date, p: UpsertListPayload): ActionResult {
  const s = clone(state);
  const name = p.name.trim();
  if (!name) throw new Error("Give the list a name");
  const existing = p.id ? s.lists.find((x) => x.id === p.id) : undefined;
  if (existing) Object.assign(existing, { name, color: p.color, icon: p.icon });
  else s.lists.push({ id: newId("l"), name, color: p.color, icon: p.icon, createdAt: now.toISOString() });
  return result(s);
}

/** Deletes a list. Its tasks are deleted too, unless `keepTasks`, which moves them to no list. */
export function deleteList(state: AppState, _now: Date, id: string, keepTasks = false): ActionResult {
  const s = clone(state);
  s.lists = s.lists.filter((l) => l.id !== id);
  if (keepTasks) s.tasks.forEach((t) => t.listId === id && (t.listId = null));
  else s.tasks = s.tasks.filter((t) => t.listId !== id);
  return result(s);
}

export function updateSettings(state: AppState, _now: Date, settings: AppSettings, name: string | null): ActionResult {
  const s = clone(state);
  s.settings = { ...settings };
  if (name !== null) s.profile.name = name.trim();
  syncRoutines(s, _now);
  return result(s);
}

/** Adds or removes the morning and evening routine tasks to match the planner. Keeps edited steps. Mutates. */
export function syncRoutines(state: AppState, now: Date, steps?: { morning: string[]; evening: string[] }): void {
  const p = state.settings.planner;
  for (const kind of ["morning", "evening"] as const) {
    const want = p.enabled && (kind === "morning" ? p.morningRoutine : p.eveningRoutine);
    const has = state.tasks.some((t) => t.routine === kind);
    if (!want) {
      if (has) state.tasks = state.tasks.filter((t) => t.routine !== kind);
    } else if (!has) {
      state.tasks.push({
        id: newId("t"),
        title: kind === "morning" ? "Morning routine" : "Evening routine",
        noteIds: [],
        haunt: null,
        listId: null,
        date: todayOf(state, now),
        time: null,
        repeat: { every: 1, unit: "day", weekdays: [] },
        subtasks: (steps?.[kind] ?? ROUTINE_TEMPLATES[kind]).map((title) => ({ id: newId("c"), title, done: false })),
        completedDay: null,
        completedAt: null,
        createdAt: now.toISOString(),
        routine: kind,
      });
    }
  }
}


const URL_RE = /https?:\/\//i;

/**
 * Text shared to Quests from another app. An AI reply with a tasks block adds every task in it;
 * anything else is one task: the subject or first line is the title (quick-add words work), and
 * long text or links go in the notes. [idSeed] gives fixed ids, so replaying a queued share adds nothing.
 */
export function addShared(state: AppState, now: Date, text: string, subject?: string, idSeed?: string): ActionResult & { added: number } {
  let s = clone(state);
  const day = todayOf(s, now);
  const body = text.trim();
  let payloads: UpsertTaskPayload[];
  if (looksLikeTasks(body)) {
    payloads = parseTasksReply(body, day, s).tasks;
  } else {
    const sub = subject?.trim();
    const head = (sub || body.split(/\r?\n/)[0]).slice(0, 120);
    const p = parseQuick(head, day, s.lists);
    const note = sub || body.includes("\n") || URL_RE.test(body) ? { title: p.title, body } : undefined;
    payloads = [{ id: null, title: p.title, newNote: note, listId: p.listId, date: p.date ?? (p.repeat ? null : day), time: p.time, repeat: p.repeat, subtasks: [] }];
  }
  let added = 0;
  payloads.forEach((p, i) => {
    const id = idSeed ? `${idSeed}-${i}` : null;
    if (id && s.tasks.some((t) => t.id === id)) return;
    s = upsertTask(s, now, p).state;
    if (id) s.tasks[s.tasks.length - 1].id = id;
    added += 1;
  });
  return { ...result(s), added };
}

/**
 * Applies what the user did from notifications, in time order, settling days in between.
 * Unknown or already-done tasks are skipped. Ends rolled over to `now`.
 */
export function applyQueue(state: AppState, now: Date, queue: QueuedAction[]): ActionResult {
  let s = clone(state);
  let done = 0;
  for (const a of [...queue].sort((x, y) => x.atMillis - y.atMillis)) {
    const at = new Date(Math.min(a.atMillis, now.getTime()));
    applyRollover(s, at);
    if (a.type === "share") {
      s = addShared(s, at, a.title, undefined, a.taskId).state;
      continue;
    }
    if (a.type === "add") {
      if (s.tasks.some((t) => t.id === a.taskId) || !a.title.trim()) continue;
      s.tasks.push({
        id: a.taskId, title: a.title.trim(), noteIds: [], haunt: null, listId: null, date: a.day, time: null, repeat: null,
        subtasks: [], completedDay: null, completedAt: null, createdAt: at.toISOString(),
      });
      continue;
    }
    const t = s.tasks.find((x) => x.id === a.taskId);
    if (!t || isDoneOn(t, a.day) || (!isRepeating(t) && t.completedAt)) continue;
    s = markDone(s, at, t, a.day).state;
    done += 1;
  }
  applyRollover(s, now);
  return result(s, done ? ["done"] : []);
}

export interface DisruptInput {
  kind: DisruptionKind;
  at?: string | null;
  lateBy?: number;
  moveAlarm?: boolean;
}

/** Disrupt today: replaces any disruption for today. Slept in clears earlier times on today's open one-offs. */
export function disrupt(state: AppState, now: Date, d: DisruptInput): ActionResult {
  const base = state.disruptions.some((x) => x.day === todayOf(state, now)) ? undoDisruption(state, now).state : state;
  const s = clone(base);
  const day = todayOf(s, now);
  const at = d.kind === "slept-in" ? (validTime(d.at ?? null) ?? clockOf(now.getTime())) : validTime(d.at ?? null);
  const untimed: { id: string; time: string }[] = [];
  if (d.kind === "slept-in" && at) {
    for (const t of s.tasks) {
      if (isRepeating(t) || t.date !== day || t.completedAt !== null || !t.time || t.time >= at) continue;
      untimed.push({ id: t.id, time: t.time });
      t.time = null;
    }
  }
  s.disruptions.push({
    day, kind: d.kind, at,
    lateBy: d.kind === "late-night" ? Math.max(1, Math.min(6, d.lateBy ?? 2)) : 0,
    moveAlarm: d.kind === "late-night" && !!d.moveAlarm,
    untimed,
  });
  return result(s);
}

/** Removes today's disruption and puts back any times it cleared. */
export function undoDisruption(state: AppState, now: Date): ActionResult {
  const s = clone(state);
  const day = todayOf(s, now);
  const d = s.disruptions.find((x) => x.day === day);
  if (!d) return result(s);
  for (const u of d.untimed) {
    const t = s.tasks.find((x) => x.id === u.id);
    if (t && t.time === null) t.time = u.time;
  }
  s.disruptions = s.disruptions.filter((x) => x !== d);
  return result(s);
}

/** Drag a wake or bed handle on the dial: today's kind of day (weekday or weekend), snapped to 15 minutes. */
export function setSleepTime(state: AppState, now: Date, which: "wake" | "bed", time: string): ActionResult {
  const [h, m] = time.split(":").map(Number);
  const total = (Math.round(((h || 0) * 60 + (m || 0)) / 15) * 15) % 1440;
  const hhmm = `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  const day = todayOf(state, now);
  const weekend = (d: string) => dayOfWeekMon0(d) >= 5;
  const p = { ...state.settings.planner };
  if (which === "wake") p[weekend(day) ? "weekendWake" : "wake"] = hhmm;
  else p[weekend(addDays(day, 1)) ? "weekendBed" : "bed"] = hhmm;
  const s = clone(state);
  s.settings = { ...s.settings, planner: p };
  return result(s);
}
