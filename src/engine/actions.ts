import { AppSettings, AppState, Task, UpsertProjectPayload, UpsertTaskPayload } from "../types/quests";
import { cycleDay } from "./dates";
import { dailyProgress } from "./progress";
import { newId } from "./seed";

export type AppEvent = "done" | "day-cleared";

export interface ActionResult {
  state: AppState;
  events: AppEvent[];
}

const clone = (s: AppState): AppState => structuredClone(s);
const result = (state: AppState, events: AppEvent[] = []): ActionResult => ({ state, events });

function findTask(state: AppState, id: string): Task {
  const t = state.tasks.find((x) => x.id === id);
  if (!t) throw new Error("Task not found");
  return t;
}

const todayOf = (state: AppState, now: Date) => cycleDay(now, state.settings.dailyResetHour);

function historyEntry(state: AppState, day: string) {
  let e = state.history.find((h) => h.cycleDate === day);
  if (!e) {
    e = { cycleDate: day, percent: 0, tasksDone: 0, focusMinutes: 0 };
    state.history.push(e);
    state.history.sort((a, b) => a.cycleDate.localeCompare(b.cycleDate));
    if (state.history.length > 120) state.history.splice(0, state.history.length - 120);
  }
  return e;
}

/** Marks a task done. Mutates `s` (already a clone). */
function markDone(s: AppState, now: Date, t: Task): ActionResult {
  const before = dailyProgress(s, now);
  const day = todayOf(s, now);
  t.currentCount = t.targetCount;
  t.checklist.forEach((c) => (c.done = true));
  t.completedAt = now.toISOString();
  t.completedDay = day;
  s.profile.totalDone += 1;
  const h = historyEntry(s, day);
  h.tasksDone += 1;
  const after = dailyProgress(s, now);
  h.percent = after.percent;
  const events: AppEvent[] = ["done"];
  if (!after.restDay && before.percent < 100 && after.percent >= 100) events.push("day-cleared");
  return result(s, events);
}

export function completeTask(state: AppState, now: Date, id: string): ActionResult {
  const s = clone(state);
  const t = findTask(s, id);
  if (t.completedAt) throw new Error("Task is already done");
  return markDone(s, now, t);
}

export function uncompleteTask(state: AppState, now: Date, id: string): ActionResult {
  const s = clone(state);
  const t = findTask(s, id);
  if (!t.completedAt) return result(s);
  const day = t.completedDay ?? todayOf(s, now);
  t.completedAt = null;
  t.completedDay = null;
  t.currentCount = 0;
  t.checklist.forEach((c) => (c.done = false));
  s.profile.totalDone = Math.max(0, s.profile.totalDone - 1);
  const h = historyEntry(s, day);
  h.tasksDone = Math.max(0, h.tasksDone - 1);
  if (day === todayOf(s, now)) h.percent = dailyProgress(s, now).percent;
  return result(s);
}

export function stepTask(state: AppState, now: Date, id: string, delta: number): ActionResult {
  const s = clone(state);
  const t = findTask(s, id);
  if (t.completedAt) throw new Error("Task is already done");
  t.currentCount = Math.max(0, Math.min(t.targetCount, t.currentCount + delta));
  if (t.currentCount >= t.targetCount) return markDone(s, now, t);
  return result(s);
}

export function toggleChecklist(state: AppState, now: Date, taskId: string, itemId: string): ActionResult {
  const s = clone(state);
  const t = findTask(s, taskId);
  if (t.completedAt) throw new Error("Task is already done");
  const item = t.checklist.find((c) => c.id === itemId);
  if (!item) throw new Error("Checklist item not found");
  item.done = !item.done;
  if (t.checklist.length > 0 && t.checklist.every((c) => c.done)) return markDone(s, now, t);
  return result(s);
}

export function upsertTask(state: AppState, now: Date, p: UpsertTaskPayload): ActionResult {
  const s = clone(state);
  const title = p.title.trim();
  if (!title) throw new Error("Give the task a name");
  const existing = p.id ? s.tasks.find((t) => t.id === p.id) : undefined;
  const target = Math.max(1, Math.round(p.targetCount));
  const checklist = p.checklist.map((x) => x.trim()).filter(Boolean).map((title, i) => {
    const prev = existing?.checklist[i];
    return prev && prev.title === title ? prev : { id: newId("c"), title, done: false };
  });
  const weight = ([1, 2, 3] as const).includes(p.weight) ? p.weight : 2;
  const t: Task = {
    id: existing?.id ?? newId("t"),
    title,
    notes: p.notes.trim(),
    kind: p.kind,
    projectId: p.projectId,
    weight,
    targetCount: target,
    currentCount: existing ? Math.min(existing.currentCount, target) : 0,
    checklist,
    focusMinutes: Math.max(5, Math.round(p.focusMinutes)),
    dueDate: p.kind === "todo" ? p.dueDate : null,
    repeat: p.kind === "routine" ? p.repeat ?? { type: "daily" } : null,
    slot: p.slot,
    reminderTime: p.reminderTime || null,
    completedDay: existing?.completedDay ?? null,
    completedAt: existing?.completedAt ?? null,
    createdAt: existing?.createdAt ?? now.toISOString(),
  };
  if (existing) Object.assign(existing, t);
  else s.tasks.push(t);
  return result(s);
}

export function quickAdd(state: AppState, now: Date, title: string, mode: "today" | "routine"): ActionResult {
  return upsertTask(state, now, {
    id: null, title, notes: "", kind: mode === "today" ? "todo" : "routine", projectId: null, weight: 2,
    targetCount: 1, checklist: [], focusMinutes: 25,
    dueDate: mode === "today" ? todayOf(state, now) : null,
    repeat: mode === "routine" ? { type: "daily" } : null, slot: "anytime", reminderTime: null,
  });
}

export function deleteTask(state: AppState, _now: Date, id: string): ActionResult {
  const s = clone(state);
  s.tasks = s.tasks.filter((t) => t.id !== id);
  return result(s);
}

export function upsertProject(state: AppState, now: Date, p: UpsertProjectPayload): ActionResult {
  const s = clone(state);
  const title = p.title.trim();
  if (!title) throw new Error("Give the project a name");
  const existing = p.id ? s.projects.find((x) => x.id === p.id) : undefined;
  if (existing) Object.assign(existing, { title, notes: p.notes.trim() });
  else s.projects.push({ id: newId("p"), title, notes: p.notes.trim(), archived: false, createdAt: now.toISOString() });
  return result(s);
}

export function deleteProject(state: AppState, _now: Date, id: string): ActionResult {
  const s = clone(state);
  s.projects = s.projects.filter((p) => p.id !== id);
  s.tasks.forEach((t) => {
    if (t.projectId === id) t.projectId = null;
  });
  return result(s);
}

export function completeFocusSession(state: AppState, now: Date, taskId: string | null, minutes: number): ActionResult {
  const s = clone(state);
  const mins = Math.max(1, Math.round(minutes));
  s.profile.totalFocusMinutes += mins;
  historyEntry(s, todayOf(s, now)).focusMinutes += mins;
  if (taskId) {
    const t = s.tasks.find((x) => x.id === taskId);
    if (t && !t.completedAt) return stepTask(s, now, taskId, 1);
  }
  return result(s);
}

export function updateSettings(state: AppState, _now: Date, settings: AppSettings, name: string | null): ActionResult {
  const s = clone(state);
  s.settings = { ...settings };
  if (name !== null) s.profile.name = name.trim();
  return result(s);
}
