/**
 * What the Live Update (status-bar chip + promoted notification) shows right now. Decided here, drawn by the
 * Android side, so the rules are shared and tested.
 */
import type { AppState, DayPhase } from "../types/quests";
import { addDays, instantInCycle } from "../engine/dates";
import { poolFor } from "../engine/progress";
import { clockOf, planFor } from "../engine/planner";

export type LiveKind = "empty" | "left" | "soon" | "late" | "haunt" | "routine" | "winddown" | "asleep" | "done" | "plan";
export type LiveIcon = "todo" | "clock" | "late" | "ghost" | "sunrise" | "moon" | "check";
export type LiveAction = "done" | "next" | "snooze" | "add" | "step" | "tomorrow" | "plan" | "moveAll";

export interface LiveBar {
  max: number;
  progress: number;
  /** Colour null: the palette's accent. */
  segments: { length: number; color: string | null }[];
  points: { at: number; color: string }[];
}

export interface LiveView {
  kind: LiveKind;
  icon: LiveIcon;
  /** Task the actions act on (the routine for "step"). */
  taskId: string | null;
  /** Routine step "step" ticks. */
  stepId: string | null;
  title: string;
  text: string;
  /** Status-bar chip text (≤ 7 chars); "" when [countdownTo] drives the chip or there's nothing to say. */
  chip: string;
  /** Chip counts down to this instant (ms). */
  countdownTo: number | null;
  bar: LiveBar | null;
  /** Up to 3 tasks after the current one: "18:00 Cook" or "Laundry". */
  next: string[];
  /** At most 3, in order. */
  actions: LiveAction[];
  /** When what's shown changes next (re-post then), or null. */
  refreshAt: number | null;
}

/** The parts of the island view the Live Update reads. */
export interface LiveInput {
  day: string;
  progress: { done: number; total: number };
  queue: string[];
  overdue: { id: string }[];
  open: LiveTask[];
  done: LiveTask[];
  all: LiveTask[];
  haunting: LiveTask[];
  phase: DayPhase;
}

interface LiveTask {
  id: string;
  title: string;
  color: string;
  listName: string;
  time: string | null;
  dueAt: number | null;
  dateLabel: string;
  haunt: { age: number; tier: string } | null;
}

const MIN = 60_000;
const label = (t: LiveTask) => (t.time ? `${t.time} ${t.title}` : t.title);
const minutesOfDay = (ms: number) => new Date(ms).getHours() * 60 + new Date(ms).getMinutes();
const clockMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

function base(over: Partial<LiveView> & Pick<LiveView, "kind" | "icon" | "title">): LiveView {
  return { taskId: null, stepId: null, text: "", chip: "", countdownTo: null, bar: null, next: [], actions: [], refreshAt: null, ...over };
}

function dayBar(s: AppState, v: LiveInput, nowMs: number): LiveBar | null {
  if (s.settings.planner.enabled) {
    const plan = planFor(s, v.day);
    const max = Math.round((plan.bedAt - plan.wakeAt) / MIN);
    const offset = (ms: number) => Math.round((ms - plan.wakeAt) / MIN);
    const points = [...v.open, ...v.done]
      .filter((t) => t.dueAt !== null && t.dueAt >= plan.wakeAt && t.dueAt <= plan.bedAt)
      .sort((a, b) => a.dueAt! - b.dueAt!)
      .map((t) => ({ at: offset(t.dueAt!), color: t.color }));
    return { max, progress: Math.min(max, Math.max(0, offset(nowMs))), segments: [{ length: max, color: null }], points };
  }
  if (!v.progress.total) return null;
  const tasks = [...v.done, ...v.open];
  return { max: tasks.length, progress: v.done.length, segments: tasks.map((t) => ({ length: 1, color: t.color })), points: [] };
}

function planText(s: AppState, v: LiveInput): { text: string; left: number } {
  const left = v.open.length + v.overdue.length;
  const tomorrow = poolFor(s, addDays(v.day, 1)).length;
  const first = left ? `${left} left today` : "Today's done";
  return { text: `${first} · ${tomorrow ? `${tomorrow} on tomorrow` : "nothing on tomorrow yet"}`, left };
}

function inCheckWindow(s: AppState, nowMs: number): boolean {
  if (!s.settings.checkEnabled) return false;
  const m = minutesOfDay(nowMs);
  return m >= clockMinutes(s.settings.checkTime) || m < s.settings.dailyResetHour * 60;
}

/** What the Live Update shows; [cursor] steps through the queue ("Next"). */
export function liveFor(s: AppState, nowMs: number, v: LiveInput, cursor = 0): LiveView {
  const live = decide(s, nowMs, v, cursor);
  const soon: number[] = [];
  for (const t of v.open) {
    if (t.dueAt === null) continue;
    soon.push(t.dueAt - 60 * MIN, t.dueAt);
  }
  if (v.phase.untilMs !== null) soon.push(v.phase.untilMs);
  const check = s.settings.checkEnabled ? instantInCycle(v.day, s.settings.checkTime, s.settings.dailyResetHour) : null;
  if (check !== null) soon.push(check);
  if (live.kind === "late" && live.chip.endsWith("late")) soon.push(nowMs + 5 * MIN);
  const next = soon.filter((ms) => ms > nowMs).sort((a, b) => a - b)[0];
  return { ...live, refreshAt: next ?? null };
}

function decide(s: AppState, nowMs: number, v: LiveInput, cursor: number): LiveView {
  const ph = v.phase;
  if (ph.kind === "sleep") {
    return base({ kind: "asleep", icon: "moon", title: "Sleeping", text: ph.label, chip: ph.untilMs ? clockOf(ph.untilMs) : "" });
  }
  if (ph.kind === "winddown") {
    return base({
      kind: "winddown", icon: "moon", title: "Wind down", text: ph.untilMs ? `Bed at ${clockOf(ph.untilMs)}` : "",
      countdownTo: ph.untilMs, actions: ["plan", "add"],
    });
  }
  if (ph.kind === "routine" && ph.routineId) {
    const morning = s.tasks.find((t) => t.id === ph.routineId)?.routine !== "evening";
    const steps = ph.total > 0;
    return base({
      kind: "routine", icon: morning ? "sunrise" : "moon", taskId: ph.routineId, stepId: ph.stepId,
      title: morning ? "Morning routine" : "Evening routine",
      text: steps ? `${Math.min(ph.done + 1, ph.total)} of ${ph.total}${ph.stepTitle ? ` · ${ph.stepTitle}` : ""}` : "",
      chip: steps ? `${Math.min(ph.done + 1, ph.total)}/${ph.total}` : "",
      bar: steps ? { max: ph.total, progress: ph.done, segments: Array.from({ length: ph.total }, () => ({ length: 1, color: null })), points: [] } : null,
      actions: steps && ph.stepId ? ["step", "add"] : ["done", "add"],
    });
  }
  if (inCheckWindow(s, nowMs)) {
    const p = planText(s, v);
    return base({ kind: "plan", icon: "todo", title: "Plan tomorrow", text: p.text, bar: dayBar(s, v, nowMs), actions: p.left ? ["plan", "moveAll"] : ["plan"] });
  }

  const byId = new Map(v.all.map((t) => [t.id, t]));
  for (const t of [...v.open, ...v.haunting]) byId.set(t.id, t);
  const ordered = v.queue.flatMap((id) => byId.get(id) ?? []);
  const shift = ordered.length ? ((cursor % ordered.length) + ordered.length) % ordered.length : 0;
  const queue = [...ordered.slice(shift), ...ordered.slice(0, shift)];
  const cur = queue[0];
  if (!cur) {
    if (!v.progress.total) return base({ kind: "empty", icon: "todo", title: "Nothing due today", actions: ["add"] });
    return base({
      kind: "done", icon: "check", title: "All done", text: `${v.progress.done} of ${v.progress.total} done`, chip: "Done",
      bar: dayBar(s, v, nowMs), actions: ["add"],
    });
  }

  const more = queue.length > 1;
  const withNext = (first: LiveAction[], last?: LiveAction): LiveAction[] =>
    [...first, ...(more ? (["next"] as LiveAction[]) : []), ...(last ? [last] : [])].slice(0, 3);
  const common = { taskId: cur.id, title: cur.title, next: queue.slice(1, 4).map(label), bar: dayBar(s, v, nowMs) };
  const overdue = v.overdue.some((o) => o.id === cur.id);

  if (overdue) {
    return base({ ...common, kind: "late", icon: "late", text: `Was due ${cur.dateLabel.toLowerCase()}`, chip: "Overdue", actions: withNext(["done", "tomorrow"]) });
  }
  if (cur.dueAt !== null) {
    const left = cur.dueAt - nowMs;
    if (left > 0 && left <= 60 * MIN) {
      const mins = Math.ceil(left / MIN);
      return base({
        ...common, kind: "soon", icon: "clock", text: [cur.time, cur.listName].filter(Boolean).join(" · "), countdownTo: cur.dueAt,
        bar: { max: 60, progress: 60 - mins, segments: [{ length: 60, color: cur.color }], points: [{ at: 60, color: cur.color }] },
        actions: withNext(["done", "snooze"]),
      });
    }
    if (left <= 0) {
      const late = Math.floor(-left / MIN);
      return base({
        ...common, kind: "late", icon: "late", text: `Was due ${cur.time}`, chip: late < 60 ? `${late}m late` : `${Math.floor(late / 60)}h late`,
        actions: withNext(["done", "snooze"]),
      });
    }
  }
  if (cur.haunt) {
    return base({ ...common, kind: "haunt", icon: "ghost", text: `Haunting · ${cur.haunt.age} days`, chip: `${queue.length} left`, actions: withNext(["done", "tomorrow"]) });
  }
  const count = v.open.length + v.overdue.length;
  return base({
    ...common, kind: "left", icon: "todo", text: [cur.listName, cur.time].filter(Boolean).join(" · ") || `${count} left today`,
    chip: `${count} left`, actions: withNext(["done"], "add"),
  });
}
