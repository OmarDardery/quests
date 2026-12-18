/** Day planner rules: the shape of a day, sleep windows and conflicts. Pure; times use the reset-hour cycle. */
import { AppState, DayPhase, Disruption, DisruptionKind } from "../types/quests";
import { addDays, cycleDay, dayOfWeekMon0, parseDay } from "./dates";
import { instantInCycle } from "./notifications";
import { disruptionOn, isDoneOn, poolFor } from "./progress";

export { disruptionOn };

const MIN = 60_000;
const HOUR = 60 * MIN;

export interface DayPlan {
  day: string;
  /** Morning of `day`. */
  wakeAt: number;
  /** The night after `day`. */
  bedAt: number;
  windDownAt: number;
  disruption: Disruption | null;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Local HH:MM of an instant. */
export function clockOf(ms: number): string {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const isWeekend = (day: string) => dayOfWeekMon0(day) >= 5;


/** HH:MM on the calendar date `day`. */
function onDate(day: string, hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  const d = parseDay(day);
  d.setHours(h || 0, m || 0, 0, 0);
  return d.getTime();
}

/**
 * Wake, bed and wind-down for a day. Weekend wake on Saturday and Sunday; weekend bed on the nights
 * before them (Friday and Saturday). Applies the day's disruption, and yesterday's late night when it moved the alarm.
 */
export function planFor(state: AppState, day: string): DayPlan {
  const p = state.settings.planner;
  const reset = state.settings.dailyResetHour;
  const disruption = disruptionOn(state, day);
  const yesterday = disruptionOn(state, addDays(day, -1));

  let wakeAt = onDate(day, isWeekend(day) ? p.weekendWake : p.wake);
  if (disruption?.kind === "slept-in" && disruption.at) wakeAt = onDate(day, disruption.at);
  else if (yesterday?.kind === "late-night" && yesterday.moveAlarm) wakeAt += yesterday.lateBy * HOUR;

  const bedTime = isWeekend(addDays(day, 1)) ? p.weekendBed : p.bed;
  let bedAt = instantInCycle(day, bedTime, reset) ?? onDate(day, "23:00");
  if (bedAt <= wakeAt) bedAt += 24 * HOUR;
  if (disruption?.kind === "late-night") bedAt += disruption.lateBy * HOUR;

  return { day, wakeAt, bedAt, windDownAt: bedAt - p.windDownMinutes * MIN, disruption };
}

/** The sleep interval (bed → next wake) containing `ms`, or null. Null when the planner is off. */
export function sleepWindowAt(state: AppState, ms: number): { from: number; to: number } | null {
  if (!state.settings.planner.enabled) return null;
  const cd = cycleDay(new Date(ms), state.settings.dailyResetHour);
  for (const d of [addDays(cd, -1), cd]) {
    const from = planFor(state, d).bedAt;
    const to = planFor(state, addDays(d, 1)).wakeAt;
    if (ms >= from && ms < to) return { from, to };
  }
  return null;
}

/** A task time that falls during sleep, with a suggestion: 30 minutes after waking. */
export function sleepConflict(state: AppState, date: string, time: string): { from: string; to: string; suggest: { date: string; time: string } } | null {
  const ms = instantInCycle(date, time, state.settings.dailyResetHour);
  if (ms === null) return null;
  const w = sleepWindowAt(state, ms);
  if (!w) return null;
  const after = w.to + 30 * MIN;
  return { from: clockOf(w.from), to: clockOf(w.to), suggest: { date: cycleDay(new Date(after), state.settings.dailyResetHour), time: clockOf(after) } };
}

function inMinutes(ms: number): string {
  const m = Math.max(1, Math.round(ms / MIN));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
}

const DAY_PHASE: DayPhase = { kind: "day", label: "", untilMs: null, routineId: null, stepId: null, stepTitle: null, done: 0, total: 0 };

/** The island's phase at `nowMs`. Planner off: always the ordinary day. */
export function phaseAt(state: AppState, nowMs: number): DayPhase {
  const p = state.settings.planner;
  if (!p.enabled) return { ...DAY_PHASE };
  const sleep = sleepWindowAt(state, nowMs);
  if (sleep) {
    const wake = clockOf(sleep.to);
    return { ...DAY_PHASE, kind: "sleep", label: p.alarm.enabled ? `Sleeping · alarm ${wake}` : `Sleeping · up at ${wake}`, untilMs: sleep.to };
  }
  const day = cycleDay(new Date(nowMs), state.settings.dailyResetHour);
  const plan = planFor(state, day);
  const open = (kind: "morning" | "evening") => poolFor(state, day).find((t) => t.routine === kind && !isDoneOn(t, day));
  const routine = (kind: "morning" | "evening", untilMs: number): DayPhase | null => {
    const t = open(kind);
    if (!t) return null;
    const done = t.subtasks.filter((c) => c.done).length;
    const step = t.subtasks.find((c) => !c.done) ?? null;
    const name = kind === "morning" ? "Morning routine" : "Evening routine";
    return {
      kind: "routine", label: t.subtasks.length ? `${name} · ${Math.min(done + 1, t.subtasks.length)} of ${t.subtasks.length}` : name,
      untilMs, routineId: t.id, stepId: step?.id ?? null, stepTitle: step?.title ?? null, done, total: t.subtasks.length,
    };
  };
  if (nowMs >= plan.windDownAt && nowMs < plan.bedAt) {
    return routine("evening", plan.bedAt) ?? { ...DAY_PHASE, kind: "winddown", label: `Wind down · bed in ${inMinutes(plan.bedAt - nowMs)}`, untilMs: plan.bedAt };
  }
  const morningEnd = plan.wakeAt + 2 * HOUR;
  if (nowMs >= plan.wakeAt && nowMs < morningEnd) {
    const r = routine("morning", morningEnd);
    if (r) return r;
  }
  return { ...DAY_PHASE, untilMs: plan.windDownAt > nowMs ? plan.windDownAt : null };
}

export const DISRUPT_NAMES: Record<DisruptionKind, string> = {
  "slept-in": "Slept in",
  "late-night": "Late night",
  out: "Out all day",
  off: "Off day",
};

/** The card text for today's disruption. */
export function disruptionLabel(d: Disruption): string {
  switch (d.kind) {
    case "slept-in": return `Slept in · up at ${d.at ?? "now"}, morning routine skipped`;
    case "late-night": return `Late night · bed ${d.lateBy} h later${d.moveAlarm ? ", alarm moved too" : ""}`;
    case "out": return d.at ? `Out all day · repeats paused, quiet until ${d.at}` : "Out all day · repeats paused";
    case "off": return "Off day · repeats paused, streak safe";
  }
}
