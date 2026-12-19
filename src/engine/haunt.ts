/** Haunt: an undated task that grows louder the longer it sits. Pure. */
import { AppState, Task } from "../types/quests";
import { daysBetween, instantInCycle } from "./dates";
import { byTime, isDoneOn, overdue, poolFor, today } from "./progress";

export type HauntTier = "calm" | "warm" | "hot";
/** Age at which a haunting task turns hot, and its nudges start. */
export const HOT_DAYS = 7;
const WARM_DAYS = 3;
const HOUR = 3_600_000;

export const canHaunt = (t: Pick<Task, "date" | "repeat">) => t.date === null && t.repeat === null;

export function hauntAge(t: Task, day: string): number {
  return t.haunt ? Math.max(0, daysBetween(t.haunt.since, day)) : 0;
}

export function hauntTier(age: number): HauntTier {
  return age >= HOT_DAYS ? "hot" : age >= WARM_DAYS ? "warm" : "calm";
}

/** Open haunting tasks, oldest first. */
export function haunting(state: AppState): Task[] {
  return state.tasks
    .filter((t) => t.haunt && canHaunt(t) && t.completedAt === null)
    .sort((a, b) => a.haunt!.since.localeCompare(b.haunt!.since) || a.createdAt.localeCompare(b.createdAt));
}

/**
 * The order the island pill goes through: today's tasks due within the hour, then hot haunting tasks,
 * then the rest of today in time order, then overdue, then warm and calm haunting tasks.
 */
export function pillOrder(state: AppState, nowMs: number): Task[] {
  const now = new Date(nowMs);
  const day = today(state, now);
  const open = poolFor(state, day).filter((t) => !isDoneOn(t, day)).sort(byTime);
  const soon = open.filter((t) => t.time && (instantInCycle(day, t.time, state.settings.dailyResetHour) ?? Infinity) <= nowMs + HOUR);
  const ghosts = haunting(state);
  const hot = ghosts.filter((t) => hauntTier(hauntAge(t, day)) === "hot");
  return [...soon, ...hot, ...open.filter((t) => !soon.includes(t)), ...overdue(state, now), ...ghosts.filter((t) => !hot.includes(t))];
}

export function currentTask(state: AppState, nowMs: number): string | null {
  return pillOrder(state, nowMs)[0]?.id ?? null;
}
