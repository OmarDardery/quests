/** The day-at-a-glance dial: what to draw for a window of time. Pure. */
import { AppState, DialMark, DialModel, DialSegment } from "../types/quests";
import { addDays, cycleDay } from "./dates";
import { instantInCycle } from "./dates";
import { clockOf, planFor } from "./planner";
import { isDoneOn, poolFor } from "./progress";
import { LIST_COLORS, NO_LIST_COLOR } from "./seed";

const MIN = 60_000;
const HOUR = 60 * MIN;
/** Marks closer than this to the first of their cluster stack outward. */
const LANE_GAP = 15 * MIN;

/** The Today header arc: two hours back, four ahead. */
export function arcWindow(nowMs: number): { from: number; to: number } {
  return { from: nowMs - 2 * HOUR, to: nowMs + 4 * HOUR };
}

/** The full dial: the clock day (midnight to midnight) containing now. */
export function fullWindow(nowMs: number): { from: number; to: number } {
  const d = new Date(nowMs);
  const from = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const to = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
  return { from, to };
}

/** Degrees clockwise from 00:00 at the top, by the local clock (right on clock-change days too). */
export function angleOf(at: number): number {
  const d = new Date(at);
  return ((d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60) / 1440) * 360;
}

/** Cycle days whose times can fall in [from, to). */
function daysIn(state: AppState, from: number, to: number): string[] {
  const reset = state.settings.dailyResetHour;
  const last = cycleDay(new Date(to - 1), reset);
  const days: string[] = [];
  for (let d = addDays(cycleDay(new Date(from), reset), -1); d <= last; d = addDays(d, 1)) days.push(d);
  return days;
}

export function dialFor(state: AppState, nowMs: number, from: number, to: number): DialModel {
  const reset = state.settings.dailyResetHour;
  const days = daysIn(state, from, to);
  const listColor = new Map(state.lists.map((l) => [l.id, LIST_COLORS[l.color] ?? NO_LIST_COLOR]));

  const marks: DialMark[] = [];
  for (const day of days) {
    for (const t of poolFor(state, day)) {
      if (!t.time || t.routine) continue;
      const at = instantInCycle(day, t.time, reset);
      if (at === null || at < from || at >= to) continue;
      marks.push({ id: t.id, title: t.title, at, color: (t.listId && listColor.get(t.listId)) || NO_LIST_COLOR, done: isDoneOn(t, day), next: false, lane: 0 });
    }
  }
  marks.sort((a, b) => a.at - b.at || a.title.localeCompare(b.title));
  // Wake and bed handles sit on the ring: a cluster starting next to one starts a lane in.
  const handles = state.settings.planner.enabled ? days.flatMap((d) => [planFor(state, d).wakeAt, planFor(state, d).bedAt]) : [];
  let clusterAt = -Infinity;
  let lane = 0;
  for (const m of marks) {
    if (m.at - clusterAt < LANE_GAP) m.lane = ++lane;
    else {
      clusterAt = m.at;
      lane = handles.some((h) => Math.abs(h - m.at) < LANE_GAP) ? 1 : 0;
      m.lane = lane;
    }
  }
  const next = marks.find((m) => !m.done && m.at >= nowMs);
  if (next) next.next = true;

  const segments: DialSegment[] = [];
  const planner = state.settings.planner;
  const clip = (s: DialSegment) => {
    const a = Math.max(s.from, from);
    const b = Math.min(s.to, to);
    if (b > a) segments.push({ ...s, from: a, to: b });
  };
  if (planner.enabled) {
    for (const day of days) {
      const plan = planFor(state, day);
      clip({ kind: "sleep", from: plan.bedAt, to: planFor(state, addDays(day, 1)).wakeAt });
      clip({ kind: "winddown", from: plan.windDownAt, to: plan.bedAt });
      for (const t of poolFor(state, day)) {
        if (!t.routine) continue;
        const total = t.subtasks.length;
        const done = isDoneOn(t, day) ? total : t.subtasks.filter((c) => c.done).length;
        const span = t.routine === "morning" ? { from: plan.wakeAt, to: plan.wakeAt + 2 * HOUR } : { from: plan.windDownAt, to: plan.bedAt };
        clip({ kind: t.routine, ...span, done, total });
      }
    }
    segments.sort((a, b) => a.from - b.from);
  }

  const today = cycleDay(new Date(nowMs), reset);
  const plan = planner.enabled ? planFor(state, today) : null;
  return {
    from,
    to,
    now: nowMs,
    segments,
    marks,
    untimed: poolFor(state, today).filter((t) => !t.time && !t.routine && !isDoneOn(t, today)).length,
    wake: plan ? clockOf(plan.wakeAt) : null,
    bed: plan ? clockOf(plan.bedAt) : null,
  };
}

/** Local whole hours in [from, to] (correct in half-hour time zones and across DST). */
export function hourTicks(from: number, to: number): number[] {
  const d = new Date(from);
  d.setMinutes(0, 0, 0);
  if (d.getTime() < from) d.setHours(d.getHours() + 1);
  const out: number[] = [];
  while (d.getTime() <= to) {
    out.push(d.getTime());
    d.setHours(d.getHours() + 1);
  }
  return out;
}
