/** First-run setup (Simple or Custom) and the Day planner offer for existing users. Pure. */
import { AppState, SetupDraft } from "../types/quests";
import { ActionResult, syncRoutines } from "./actions";
import { createInitialState, defaultSettings, ROUTINE_TEMPLATES } from "./seed";

export function setupDraft(mode: SetupDraft["mode"]): SetupDraft {
  const settings = defaultSettings(false);
  settings.planner = { ...settings.planner, enabled: true, alarm: { ...settings.planner.alarm, enabled: true } };
  return {
    mode,
    name: "",
    starters: ["chores", "routine", "personal"],
    examples: true,
    routineSteps: { morning: [...ROUTINE_TEMPLATES.morning], evening: [...ROUTINE_TEMPLATES.evening] },
    resetHour: null,
    settings,
  };
}

/** The new day starts 2 h before waking, between 03:00 and 05:00. */
export function resetHourFor(wake: string): number {
  const h = Number(wake.split(":")[0]) || 0;
  return Math.min(5, Math.max(3, h - 2));
}

/** The first saved state from a finished setup. */
export function finishSetup(now: Date, d: SetupDraft): AppState {
  const s = createInitialState(now, d.starters, d.examples, d.name);
  const planner = d.settings.planner.enabled;
  s.settings = {
    ...d.settings,
    planner: { ...d.settings.planner, alarm: { ...d.settings.planner.alarm } },
    onboarded: true,
    plannerCard: "done",
    dailyResetHour: d.resetHour ?? (planner ? resetHourFor(d.settings.planner.wake) : d.settings.dailyResetHour),
  };
  syncRoutines(s, now, d.routineSteps);
  return s;
}

/** Existing user set up the planner: only planner settings and routines change. */
export function plannerSetup(state: AppState, now: Date, d: SetupDraft): ActionResult {
  const s = structuredClone(state);
  s.settings = { ...s.settings, planner: { ...d.settings.planner, alarm: { ...d.settings.planner.alarm } }, plannerCard: "done" };
  syncRoutines(s, now, d.routineSteps);
  return { state: s, events: [] };
}

export function dismissPlannerCard(state: AppState): ActionResult {
  const s = structuredClone(state);
  s.settings = { ...s.settings, plannerCard: "done" };
  return { state: s, events: [] };
}
