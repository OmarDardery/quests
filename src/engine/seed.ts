import { AppSettings, AppState, RepeatRule, Slot, Task, TaskKind, Weight } from "../types/quests";
import { cycleDay, weekKey } from "./dates";

export type StarterPack = "student" | "work" | "home" | "fitness" | "blank";

export const WEIGHT_POINTS: Record<Weight, number> = { 1: 10, 2: 20, 3: 40 };
export const MAX_SHIELDS = 3;
export const SHIELD_EVERY = 7;

let seq = 0;
export function newId(prefix: string): string {
  const rnd =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${rnd}`;
}

interface Spec {
  title: string;
  kind?: TaskKind;
  weight?: Weight;
  repeat?: RepeatRule;
  slot?: Slot;
  target?: number;
  focus?: number;
}

export function buildTask(spec: Spec, nowIso: string): Task {
  const kind = spec.kind ?? "routine";
  return {
    id: newId("t"),
    title: spec.title,
    notes: "",
    kind,
    projectId: null,
    weight: spec.weight ?? 2,
    targetCount: spec.target ?? 1,
    currentCount: 0,
    checklist: [],
    focusMinutes: spec.focus ?? 25,
    dueDate: null,
    repeat: kind === "routine" ? spec.repeat ?? { type: "daily" } : null,
    slot: spec.slot ?? "anytime",
    reminderTime: null,
    completedDay: null,
    completedAt: null,
    createdAt: nowIso,
  };
}

const W = (days: number[]): RepeatRule => ({ type: "weekdays", days });

function packSpecs(pack: StarterPack, today: string): Spec[] {
  const every = (n: number): RepeatRule => ({ type: "interval", every: n, anchor: today });
  switch (pack) {
    case "student":
      return [
        { title: "Review lecture notes", slot: "morning", focus: 20 },
        { title: "Study block", slot: "afternoon", weight: 3, focus: 45 },
        { title: "Flashcards", slot: "evening", focus: 15 },
        { title: "Walk and drink water", slot: "anytime", focus: 15 },
        { title: "Plan tomorrow", slot: "evening", weight: 1, focus: 5, repeat: W([0, 1, 2, 3, 6]) },
        { title: "Finish 3 course modules", kind: "weekly", target: 3, focus: 45 },
      ];
    case "work":
      return [
        { title: "Clear the inbox", slot: "morning", focus: 20, repeat: W([0, 1, 2, 3, 4]) },
        { title: "Deep work block", slot: "morning", weight: 3, focus: 50, repeat: W([0, 1, 2, 3, 4]) },
        { title: "Update the task board", slot: "afternoon", focus: 10, repeat: W([0, 1, 2, 3, 4]) },
        { title: "Stretch break", slot: "afternoon", weight: 1, focus: 5 },
        { title: "Shut down for the day", slot: "evening", weight: 1, focus: 10, repeat: W([0, 1, 2, 3, 4]) },
        { title: "Ship 2 deliverables", kind: "weekly", target: 2, focus: 60 },
      ];
    case "home":
      return [
        { title: "Make the bed", slot: "morning", weight: 1, focus: 5 },
        { title: "Dishes", slot: "evening", focus: 15 },
        { title: "Laundry", slot: "afternoon", weight: 3, focus: 30, repeat: W([2, 5]) },
        { title: "Water the plants", slot: "morning", weight: 1, focus: 5, repeat: every(3) },
        { title: "Take out the trash", slot: "evening", weight: 1, focus: 5, repeat: W([0, 3]) },
        { title: "Pay the bills", slot: "anytime", weight: 3, focus: 20, repeat: { type: "monthly", day: 1 } },
        { title: "10-minute tidy", slot: "evening", focus: 10 },
        { title: "Deep clean one room", kind: "weekly", focus: 45 },
      ];
    case "fitness":
      return [
        { title: "Morning mobility", slot: "morning", focus: 10 },
        { title: "Strength session", slot: "afternoon", weight: 3, focus: 45, repeat: W([0, 2, 4]) },
        { title: "Run", slot: "morning", weight: 3, focus: 30, repeat: W([1, 3, 5]) },
        { title: "Drink 2 L of water", slot: "anytime", target: 4, focus: 5 },
        { title: "Log meals", slot: "evening", focus: 5 },
        { title: "4 workouts", kind: "weekly", target: 4, focus: 45 },
      ];
    case "blank":
      return [];
  }
}

export function defaultSettings(onboarded: boolean): AppSettings {
  return {
    dailyResetHour: 4,
    weeklyResetWeekday: 0,
    theme: "system",
    dailyCapsuleEnabled: true,
    focusCapsuleEnabled: true,
    remindersEnabled: true,
    eodWarningEnabled: true,
    eodWarningHours: 3,
    soundsEnabled: false,
    hapticsEnabled: true,
    onboarded,
  };
}

export function createInitialState(now: Date, pack: StarterPack, name: string): AppState {
  const nowIso = now.toISOString();
  const settings = defaultSettings(false);
  const today = cycleDay(now, settings.dailyResetHour);
  return {
    schemaVersion: 4,
    profile: { name: name.trim(), streakDays: 0, bestStreak: 0, streakShields: 2, totalDone: 0, totalFocusMinutes: 0 },
    settings,
    lastDailyCycle: today,
    lastWeeklyCycle: weekKey(now, settings.dailyResetHour, settings.weeklyResetWeekday),
    tasks: packSpecs(pack, today).map((s) => buildTask(s, nowIso)),
    projects: [],
    history: [],
  };
}
