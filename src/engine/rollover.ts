import { AppState } from "../types/quests";
import { addDays, cycleDay, daysBetween, weekKey } from "./dates";
import { progressFor } from "./progress";
import { MAX_SHIELDS, SHIELD_EVERY } from "./seed";

const MAX_REPLAY_DAYS = 60;

function recordHistory(state: AppState, day: string, percent: number) {
  let e = state.history.find((h) => h.cycleDate === day);
  if (!e) {
    e = { cycleDate: day, percent: 0, tasksDone: 0, focusMinutes: 0 };
    state.history.push(e);
  }
  e.percent = percent;
}

function settleDay(state: AppState, day: string) {
  const p = progressFor(state, day);
  const prof = state.profile;
  if (p.restDay) return;
  recordHistory(state, day, p.percent);
  if (p.percent >= 100) {
    prof.streakDays += 1;
    prof.bestStreak = Math.max(prof.bestStreak, prof.streakDays);
    if (prof.streakDays % SHIELD_EVERY === 0) prof.streakShields = Math.min(MAX_SHIELDS, prof.streakShields + 1);
  } else if (prof.streakShields > 0) {
    prof.streakShields -= 1;
  } else {
    prof.streakDays = 0;
  }
}

function resetKind(state: AppState, kind: "routine" | "weekly") {
  for (const t of state.tasks) {
    if (t.kind !== kind) continue;
    t.currentCount = 0;
    t.completedAt = null;
    t.completedDay = null;
    t.checklist.forEach((c) => (c.done = false));
  }
}

/** Settles every day since the last visit and resets routines and weekly tasks. Mutates `state`. */
export function applyRollover(state: AppState, now: Date): boolean {
  let changed = false;
  const { dailyResetHour, weeklyResetWeekday } = state.settings;
  const today = cycleDay(now, dailyResetHour);

  if (state.lastDailyCycle < today) {
    changed = true;
    if (daysBetween(state.lastDailyCycle, today) > MAX_REPLAY_DAYS) {
      state.profile.streakDays = 0;
      resetKind(state, "routine");
    } else {
      for (let day = state.lastDailyCycle; day < today; day = addDays(day, 1)) {
        settleDay(state, day);
        resetKind(state, "routine");
      }
    }
    state.history.sort((a, b) => a.cycleDate.localeCompare(b.cycleDate));
    if (state.history.length > 120) state.history.splice(0, state.history.length - 120);
    state.lastDailyCycle = today;
  }

  const week = weekKey(now, dailyResetHour, weeklyResetWeekday);
  if (state.lastWeeklyCycle !== week) {
    changed = true;
    state.lastWeeklyCycle = week;
    resetKind(state, "weekly");
  }
  return changed;
}
