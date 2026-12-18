import { AppState, Task } from "../types/quests";
import { cycleDay } from "./dates";
import { isScheduledOn } from "./schedule";
import { WEIGHT_POINTS } from "./seed";

export interface DayProgress {
  earned: number;
  total: number;
  percent: number;
  remaining: number;
  restDay: boolean;
}

export const isDone = (t: Task) => t.completedAt !== null;
export const points = (t: Task) => WEIGHT_POINTS[t.weight] ?? 20;

/** Tasks that make up a cycle day: routines scheduled that day + to-dos due that day. */
export function poolFor(state: AppState, day: string): Task[] {
  return state.tasks.filter((t) => isScheduledOn(t, day) || (t.kind === "todo" && t.dueDate === day));
}

export function today(state: AppState, now: Date): string {
  return cycleDay(now, state.settings.dailyResetHour);
}

export function todayPool(state: AppState, now: Date): Task[] {
  return poolFor(state, today(state, now));
}

export function progressFor(state: AppState, day: string): DayProgress {
  const pool = poolFor(state, day);
  const doneOnDay = (t: Task) => isDone(t) && (t.kind !== "todo" || t.completedDay === day);
  const total = pool.reduce((s, t) => s + points(t), 0);
  const earned = pool.filter(doneOnDay).reduce((s, t) => s + points(t), 0);
  return {
    earned,
    total,
    percent: total === 0 ? 0 : Math.round((earned / total) * 100),
    remaining: pool.filter((t) => !doneOnDay(t)).length,
    restDay: total === 0,
  };
}

export function dailyProgress(state: AppState, now: Date): DayProgress {
  return progressFor(state, today(state, now));
}

/** Open to-dos whose due date has passed. They never count against the day. */
export function overdue(state: AppState, now: Date): Task[] {
  const day = today(state, now);
  return state.tasks
    .filter((t) => t.kind === "todo" && !isDone(t) && t.dueDate !== null && t.dueDate < day)
    .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
}

/** Open to-dos with no due date. */
export function undated(state: AppState): Task[] {
  return state.tasks.filter((t) => t.kind === "todo" && t.dueDate === null && !isDone(t));
}

export function weeklyTasks(state: AppState): Task[] {
  return state.tasks.filter((t) => t.kind === "weekly");
}
