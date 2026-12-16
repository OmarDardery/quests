import { AppState } from "../types/quests";
import { addDays, cycleDay, daysBetween, weekKey } from "./dates";
import { progressFor } from "./progress";
import { defaultDailyChests, defaultWeeklyChests } from "./seed";

const MAX_REPLAY_DAYS = 60;

function recordHistory(state: AppState, day: string, percent: number) {
  let e = state.history.find((h) => h.cycleDate === day);
  if (!e) {
    e = { cycleDate: day, activityPoints: 0, questsCompleted: 0, focusMinutes: 0 };
    state.history.push(e);
  }
  e.activityPoints = percent;
}

function settleDay(state: AppState, day: string, reserve: number) {
  const p = progressFor(state, day, reserve);
  const prof = state.profile;
  if (!p.restDay || reserve > 0) recordHistory(state, day, p.percent);
  if (p.restDay) return;
  if (p.percent >= 100) {
    prof.streakDays += 1;
    prof.bestStreak = Math.max(prof.bestStreak, prof.streakDays);
  } else if (prof.streakShields > 0) {
    prof.streakShields -= 1;
  } else {
    prof.streakDays = 0;
  }
}

function resetDailies(state: AppState) {
  for (const q of state.quests) {
    if (q.kind !== "daily") continue;
    q.currentCount = 0;
    q.completedAt = null;
    q.claimedAt = null;
    q.completedDay = null;
    q.subObjectives.forEach((o) => (o.completed = false));
  }
}

/** Settles every day since the last visit and resets daily/weekly progress. Mutates `state`. */
export function applyRollover(state: AppState, now: Date): boolean {
  let changed = false;
  const { dailyResetHour, weeklyResetWeekday } = state.settings;
  const today = cycleDay(now, dailyResetHour);

  if (state.lastDailyCycle < today) {
    changed = true;
    const gap = daysBetween(state.lastDailyCycle, today);
    if (gap > MAX_REPLAY_DAYS) {
      state.profile.streakDays = 0;
      resetDailies(state);
    } else {
      let reserve = state.dailyReservePercent;
      for (let day = state.lastDailyCycle; day < today; day = addDays(day, 1)) {
        settleDay(state, day, reserve);
        resetDailies(state);
        reserve = 0;
      }
    }
    state.history.sort((a, b) => a.cycleDate.localeCompare(b.cycleDate));
    if (state.history.length > 120) state.history.splice(0, state.history.length - 120);
    state.lastDailyCycle = today;
    state.dailyReservePercent = 0;
    state.dailyChests = defaultDailyChests();
  }

  const week = weekKey(now, dailyResetHour, weeklyResetWeekday);
  if (state.lastWeeklyCycle !== week) {
    changed = true;
    state.lastWeeklyCycle = week;
    state.weeklyActivityPoints = 0;
    state.weeklyChests = defaultWeeklyChests();
    for (const q of state.quests) {
      if (q.kind !== "weekly") continue;
      q.currentCount = 0;
      q.completedAt = null;
      q.claimedAt = null;
      q.completedDay = null;
      q.subObjectives.forEach((o) => (o.completed = false));
    }
  }
  return changed;
}
