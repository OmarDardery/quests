import { AppState } from "../types/quests";
import { addDays, cycleDay } from "./dates";
import { tidyFinished } from "./history";
import { clearTicks } from "./notes";
import { isRepeating } from "./progress";

/** Clear finished occurrences of repeating tasks from before `day`. */
function resetRepeating(state: AppState, day: string) {
  for (const t of state.tasks) {
    if (!isRepeating(t) || t.completedDay === null || t.completedDay >= day) continue;
    t.completedAt = null;
    t.completedDay = null;
    t.subtasks.forEach((c) => (c.done = false));
  }
}

/** Moves the state to a new day: reopens repeating tasks, tidies finished ones, drops old disruptions. Mutates `state`. */
export function applyRollover(state: AppState, now: Date): boolean {
  const today = cycleDay(now, state.settings.dailyResetHour);
  if (state.lastDailyCycle >= today) return false;
  resetRepeating(state, today);
  clearTicks(state, state.lastDailyCycle, today);
  tidyFinished(state, today);
  const yesterday = addDays(today, -1);
  state.disruptions = (state.disruptions ?? []).filter((d) => d.day >= yesterday);
  state.lastDailyCycle = today;
  return true;
}
