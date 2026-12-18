import { AppState } from "../types/quests";
import { addDays, cycleDay, daysBetween } from "./dates";
import { disruptionOn, isRepeating, progressFor } from "./progress";
import { MAX_SHIELDS, SHIELD_EVERY } from "./seed";

const MAX_REPLAY_DAYS = 60;

function settleDay(state: AppState, day: string) {
  if (disruptionOn(state, day)?.kind === "off") return;
  const p = progressFor(state, day);
  const prof = state.profile;
  if (p.restDay) return;
  let e = state.history.find((h) => h.cycleDate === day);
  if (!e) state.history.push((e = { cycleDate: day, percent: 0, tasksDone: 0 }));
  e.percent = p.percent;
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

/** Clear finished occurrences of repeating tasks from before `day`. */
function resetRepeating(state: AppState, day: string) {
  for (const t of state.tasks) {
    if (!isRepeating(t) || t.completedDay === null || t.completedDay >= day) continue;
    t.completedAt = null;
    t.completedDay = null;
    t.subtasks.forEach((c) => (c.done = false));
  }
}

/** Settles every day since the last visit. Mutates `state`. */
export function applyRollover(state: AppState, now: Date): boolean {
  const today = cycleDay(now, state.settings.dailyResetHour);
  if (state.lastDailyCycle >= today) return false;
  if (daysBetween(state.lastDailyCycle, today) > MAX_REPLAY_DAYS) {
    state.profile.streakDays = 0;
  } else {
    for (let day = state.lastDailyCycle; day < today; day = addDays(day, 1)) settleDay(state, day);
  }
  resetRepeating(state, today);
  const yesterday = addDays(today, -1);
  state.disruptions = (state.disruptions ?? []).filter((d) => d.day >= yesterday);
  state.history.sort((a, b) => a.cycleDate.localeCompare(b.cycleDate));
  if (state.history.length > 120) state.history.splice(0, state.history.length - 120);
  state.lastDailyCycle = today;
  return true;
}
