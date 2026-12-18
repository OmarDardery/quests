import { AppState, Task } from "../types/quests";
import { cycleDay } from "./dates";
import { occursOn } from "./schedule";

export interface DayProgress {
  done: number;
  total: number;
  percent: number;
  remaining: number;
  restDay: boolean;
}

export const isRepeating = (t: Task) => t.repeat !== null;

/** Is the task done for `day`? Repeating tasks are done per occurrence; one-offs once. */
export function isDoneOn(t: Task, day: string): boolean {
  return isRepeating(t) ? t.completedDay === day : t.completedAt !== null;
}

/** Tasks that make up a day: repeating occurrences + one-offs due that day (unless finished on an earlier day). */
export function poolFor(state: AppState, day: string): Task[] {
  return state.tasks.filter((t) =>
    isRepeating(t)
      ? occursOn(t, day)
      : t.date === day && (t.completedAt === null || (t.completedDay ?? day) >= day),
  );
}

export function today(state: AppState, now: Date): string {
  return cycleDay(now, state.settings.dailyResetHour);
}

export function progressFor(state: AppState, day: string): DayProgress {
  const pool = poolFor(state, day);
  const done = pool.filter((t) => isDoneOn(t, day)).length;
  const total = pool.length;
  return {
    done,
    total,
    percent: total === 0 ? 0 : Math.round((done / total) * 100),
    remaining: total - done,
    restDay: total === 0,
  };
}

export function dailyProgress(state: AppState, now: Date): DayProgress {
  return progressFor(state, today(state, now));
}

/** Open one-offs whose date has passed. Shown on Today, never counted. */
export function overdue(state: AppState, now: Date): Task[] {
  const day = today(state, now);
  return state.tasks
    .filter((t) => !isRepeating(t) && t.completedAt === null && t.date !== null && t.date < day)
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
}

/** One-offs finished today that were not due today (e.g. overdue ones). */
export function extraDoneToday(state: AppState, now: Date): Task[] {
  const day = today(state, now);
  return state.tasks.filter((t) => !isRepeating(t) && t.completedDay === day && t.date !== day);
}

/** Open one-offs with no date. */
export function undated(state: AppState): Task[] {
  return state.tasks.filter((t) => !isRepeating(t) && t.date === null && t.completedAt === null);
}

/** Sort by time (timed first), then title. */
export function byTime(a: Task, b: Task): number {
  if (a.time && b.time) return a.time.localeCompare(b.time);
  if (a.time) return -1;
  if (b.time) return 1;
  return a.createdAt.localeCompare(b.createdAt);
}
