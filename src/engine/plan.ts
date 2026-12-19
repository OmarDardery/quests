/** Plan tomorrow: the evening look at what's left today and what's on tomorrow. Pure. */
import { AppState, Task } from "../types/quests";
import type { ActionResult } from "./actions";
import { validTime } from "./actions";
import { addDays } from "./dates";
import { haunting } from "./haunt";
import { byTime, isDoneOn, isRepeating, overdue, poolFor, today } from "./progress";

export interface TomorrowPlan {
  tomorrow: string;
  /** One-offs still open from today and before, oldest first. */
  leftover: Task[];
  /** Everything on tomorrow, in time order. */
  planned: Task[];
  haunting: Task[];
}

export function planTomorrow(state: AppState, now: Date): TomorrowPlan {
  const day = today(state, now);
  const tomorrow = addDays(day, 1);
  const todayLeft = poolFor(state, day).filter((t) => !isRepeating(t) && !isDoneOn(t, day)).sort(byTime);
  return {
    tomorrow,
    leftover: [...overdue(state, now), ...todayLeft],
    planned: poolFor(state, tomorrow).sort(byTime),
    haunting: haunting(state),
  };
}

function oneOff(s: AppState, id: string): Task {
  const t = s.tasks.find((x) => x.id === id);
  if (!t) throw new Error("Task not found");
  if (isRepeating(t)) throw new Error("Repeating tasks keep their schedule");
  return t;
}

/** Tomorrow is planned: the evening prompt and the Plan tomorrow Live Update stop for today. */
export function markPlanned(state: AppState, now: Date): ActionResult {
  return { state: { ...state, plannedOn: today(state, now) }, events: [] };
}

/** Gives a one-off a day, or none (then no time either). A date ends haunting. */
export function moveTask(state: AppState, _now: Date, id: string, date: string | null): ActionResult {
  const s = structuredClone(state);
  const t = oneOff(s, id);
  t.date = date;
  if (!date) t.time = null;
  else t.haunt = null;
  return { state: s, events: [] };
}

export function setTaskTime(state: AppState, _now: Date, id: string, time: string | null): ActionResult {
  const s = structuredClone(state);
  const t = s.tasks.find((x) => x.id === id);
  if (!t) throw new Error("Task not found");
  t.time = validTime(time);
  return { state: s, events: [] };
}
