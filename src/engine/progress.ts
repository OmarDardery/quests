import { AppState, Disruption, Task } from "../types/quests";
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

export function disruptionOn(state: AppState, day: string): Disruption | null {
  return state.disruptions?.find((d) => d.day === day) ?? null;
}

/** Paused by Disrupt today: repeats on an Out or Off day, the morning routine after sleeping in. */
export function pausedOn(state: AppState, t: Task, day: string): boolean {
  const d = disruptionOn(state, day);
  if (!d) return false;
  if (d.kind === "out" || d.kind === "off") return isRepeating(t);
  return d.kind === "slept-in" && t.routine === "morning";
}

/** Tasks that make up a day: repeating occurrences + one-offs due that day (unless finished on an earlier day). */
export function poolFor(state: AppState, day: string): Task[] {
  return state.tasks.filter((t) =>
    (isRepeating(t)
      ? occursOn(t, day)
      : t.date === day && (t.completedAt === null || (t.completedDay ?? day) >= day)) && !pausedOn(state, t, day),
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

/** Morning routine first, evening routine last; between them by time (timed first), then age. */
export function byTime(a: Task, b: Task): number {
  const rank = (t: Task) => (t.routine === "morning" ? -1 : t.routine === "evening" ? 1 : 0);
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  if (a.time && b.time) return a.time.localeCompare(b.time);
  if (a.time) return -1;
  if (b.time) return 1;
  return a.createdAt.localeCompare(b.createdAt);
}
