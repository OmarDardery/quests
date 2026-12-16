import { AppState, Quest } from "../types/quests";
import { cycleDay } from "./dates";
import { isScheduledOn } from "./schedule";

export interface DayProgress {
  earned: number;
  total: number;
  percent: number;
  remaining: number;
  restDay: boolean;
}

export const isDone = (q: Quest) => q.claimedAt !== null;
const weight = (q: Quest) => Math.max(1, q.activityPoints);

/** Missions that make up a given cycle day: scheduled dailies + side missions due that day. */
export function poolFor(state: AppState, day: string): Quest[] {
  return state.quests.filter(
    (q) => isScheduledOn(q, day) || (q.kind === "side" && q.dueDate === day)
  );
}

export function today(state: AppState, now: Date): string {
  return cycleDay(now, state.settings.dailyResetHour);
}

export function todayPool(state: AppState, now: Date): Quest[] {
  return poolFor(state, today(state, now));
}

export function progressFor(state: AppState, day: string, reservePercent: number): DayProgress {
  const pool = poolFor(state, day);
  const doneOnDay = (q: Quest) => isDone(q) && (q.kind !== "side" || q.completedDay === day);
  const total = pool.reduce((s, q) => s + weight(q), 0);
  const earned = pool.filter(doneOnDay).reduce((s, q) => s + weight(q), 0);
  const base = total === 0 ? 0 : Math.round((earned / total) * 100);
  return {
    earned,
    total,
    percent: Math.min(100, base + reservePercent),
    remaining: pool.filter((q) => !doneOnDay(q)).length,
    restDay: total === 0,
  };
}

export function dailyProgress(state: AppState, now: Date): DayProgress {
  return progressFor(state, today(state, now), state.dailyReservePercent);
}

export function isBounty(q: Quest, now: Date, resetHour: number): boolean {
  return q.kind === "side" && !isDone(q) && q.dueDate !== null && q.dueDate < cycleDay(now, resetHour);
}

export function bounties(state: AppState, now: Date): Quest[] {
  return state.quests.filter((q) => isBounty(q, now, state.settings.dailyResetHour));
}
