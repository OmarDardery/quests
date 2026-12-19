/**
 * What the Live Update (status-bar chip + promoted notification) shows right now. Decided here, drawn by the
 * Android side, so the rules are shared and tested.
 */
import type { AppState, DayPhase } from "../types/quests";
import { addDays, instantInCycle } from "../engine/dates";
import { poolFor } from "../engine/progress";
import { clockOf, planFor } from "../engine/planner";

export type LiveKind =
  | "empty" | "left" | "soon" | "late" | "haunt" | "routine" | "winddown" | "asleep" | "done" | "plan"
  | "focus" | "focusPaused" | "focusEnd" | "event";
export type LiveIcon = "todo" | "clock" | "late" | "ghost" | "sunrise" | "moon" | "check" | "timer" | "calendar";
export type LiveAction =
  | "done" | "next" | "snooze" | "add" | "step" | "tomorrow" | "plan" | "moveAll"
  | "focus" | "pause" | "resume" | "plus5" | "stop";
/** Marker that travels along the bar, and the icons at its ends. */
export type BarIcon = "sun" | "sunrise" | "moon" | "clock" | "timer";

export interface LiveBar {
  max: number;
  progress: number;
  /** Colour null: the palette's accent. */
  segments: { length: number; color: string | null }[];
  points: { at: number; color: string }[];
  tracker: BarIcon | null;
  start: BarIcon | null;
  end: BarIcon | null;
}

/** One number for Android 17's metric view. timer: counts down to value (ms); paused: value ms left. */
export type LiveMetric =
  | { label: string; kind: "int"; value: number }
  | { label: string; kind: "text" | "time"; value: string }
  | { label: string; kind: "timer" | "paused"; value: number };

/** A calendar event for today, read on the phone and passed in; never saved. */
export interface CalEvent {
  title: string;
  start: number;
  end: number;
  allDay: boolean;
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
  /** Ask for the status-bar chip and the top of the lock screen. */
  promoted: boolean;
  /** "3 left today": the lock screen when it shows just the count. */
  summary: string;
  /** Android 17 metric view; [critical] is the one for the chip. */
  metrics: LiveMetric[];
  critical: number;
  /** Button text where it isn't the plain name ("Focus 25m"). */
  actionLabels: Partial<Record<LiveAction, string>>;
  /** Quick picks under Add: titles you finish often. */
  suggestions: string[];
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
  events: CalEvent[];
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

/** Calendar blocks on the timeline. */
const EVENT_COLOR = "#8E918F";
const MATTERS: ReadonlySet<LiveKind> = new Set(["soon", "late", "routine", "winddown", "plan", "focus", "focusPaused", "focusEnd", "event"]);

type Decided = Partial<LiveView> & Pick<LiveView, "kind" | "icon" | "title">;

function base(over: Decided): Decided {
  return { taskId: null, stepId: null, text: "", chip: "", countdownTo: null, bar: null, next: [], actions: [], ...over };
}

const plain = (b: Omit<LiveBar, "tracker" | "start" | "end">): LiveBar => ({ ...b, tracker: null, start: null, end: null });
const timedEvents = (v: LiveInput) => (v.events ?? []).filter((e) => !e.allDay && e.end > e.start);

function dayBar(s: AppState, v: LiveInput, nowMs: number): LiveBar | null {
  const events = timedEvents(v);
  if (s.settings.planner.enabled || events.length) {
    const plan = planFor(s, v.day);
    const max = Math.round((plan.bedAt - plan.wakeAt) / MIN);
    const offset = (ms: number) => Math.min(max, Math.max(0, Math.round((ms - plan.wakeAt) / MIN)));
    const points = [...v.open, ...v.done]
      .filter((t) => t.dueAt !== null && t.dueAt >= plan.wakeAt && t.dueAt <= plan.bedAt)
      .sort((a, b) => a.dueAt! - b.dueAt!)
      .map((t) => ({ at: offset(t.dueAt!), color: t.color }));
    const segments: LiveBar["segments"] = [];
    let pos = 0;
    for (const e of [...events].sort((a, b) => a.start - b.start)) {
      const from = Math.max(pos, offset(e.start));
      const to = offset(e.end);
      if (to <= from) continue;
      if (from > pos) segments.push({ length: from - pos, color: null });
      segments.push({ length: to - from, color: EVENT_COLOR });
      pos = to;
    }
    if (pos < max) segments.push({ length: max - pos, color: null });
    return { max, progress: offset(nowMs), segments, points, tracker: "sun", start: "sunrise", end: "moon" };
  }
  if (!v.progress.total) return null;
  const tasks = [...v.done, ...v.open];
  return plain({ max: tasks.length, progress: v.done.length, segments: tasks.map((t) => ({ length: 1, color: t.color })), points: [] });
}

/** Titles finished most often that aren't open today. */
function suggestions(s: AppState, v: LiveInput): string[] {
  const open = new Set([...v.open, ...v.overdue.map((o) => v.all.find((t) => t.id === o.id))].flatMap((t) => (t ? [t.title.toLowerCase()] : [])));
  const counts = new Map<string, { title: string; n: number }>();
  for (const e of s.log ?? []) {
    const key = e.title.trim().toLowerCase();
    if (!key || open.has(key)) continue;
    const c = counts.get(key);
    counts.set(key, { title: e.title.trim(), n: (c?.n ?? 0) + 1 });
  }
  return [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 3).map((c) => c.title);
}

function nextTime(v: LiveInput, nowMs: number): string | null {
  const t = v.open.filter((x) => x.dueAt !== null && x.dueAt > nowMs).sort((a, b) => a.dueAt! - b.dueAt!)[0];
  return t?.time ?? null;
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
  const count = v.open.length + v.overdue.length;
  const promote = s.settings.live?.promote ?? "matters";
  const quiet = live.kind === "empty" || live.kind === "done";
  const metrics = live.metrics ?? [
    { label: "Left", kind: "int", value: count },
    { label: "Done", kind: "int", value: v.progress.done },
    ...((t) => (t ? [{ label: "Next", kind: "time", value: t } as LiveMetric] : []))(nextTime(v, nowMs)),
  ];
  const minutes = s.settings.live?.focusMinutes ?? 25;
  const soon: number[] = [];
  for (const t of v.open) {
    if (t.dueAt === null) continue;
    soon.push(t.dueAt - 60 * MIN, t.dueAt);
  }
  if (v.phase.untilMs !== null) soon.push(v.phase.untilMs);
  const check = s.settings.checkEnabled ? instantInCycle(v.day, s.settings.checkTime, s.settings.dailyResetHour) : null;
  if (check !== null) soon.push(check);
  if (live.kind === "late" && live.chip?.endsWith("late")) soon.push(nowMs + 5 * MIN);
  if (s.focus?.endsAt) soon.push(s.focus.endsAt);
  for (const e of timedEvents(v)) soon.push(e.start - 60 * MIN, e.start, e.end);
  const next = soon.filter((ms) => ms > nowMs).sort((a, b) => a - b)[0];
  return {
    taskId: null, stepId: null, text: "", chip: "", countdownTo: null, bar: null, next: [], actions: [],
    ...live,
    refreshAt: next ?? null,
    promoted: !quiet && (promote === "always" || MATTERS.has(live.kind)),
    summary: count ? `${count} left today` : v.progress.total ? "All done" : "Nothing due today",
    metrics,
    critical: live.critical ?? 0,
    actionLabels: { focus: `Focus ${minutes}m`, ...live.actionLabels },
    suggestions: suggestions(s, v),
  };
}

function focusView(s: AppState, nowMs: number): Decided | null {
  const f = s.focus;
  if (!f || !s.tasks.some((t) => t.id === f.taskId)) return null;
  const done: LiveAction = f.stepId ? "step" : "done";
  const common = { taskId: f.taskId, stepId: f.stepId, icon: "timer" as const };
  if (f.endsAt === null) {
    const left = f.pausedLeft ?? 0;
    return base({
      ...common, kind: "focusPaused", title: f.title, text: `${Math.ceil(left / MIN)} min left`, chip: "Paused",
      bar: plain({ max: f.minutes, progress: Math.max(0, f.minutes - Math.ceil(left / MIN)), segments: [{ length: f.minutes, color: null }], points: [] }),
      actions: ["resume", done, "stop"], metrics: [{ label: "Focus", kind: "paused", value: left }],
    });
  }
  if (nowMs >= f.endsAt) {
    return base({ ...common, kind: "focusEnd", title: "Time's up", text: f.title, actions: [done, "plus5", "stop"], metrics: [{ label: "Focus", kind: "text", value: "Done" }] });
  }
  const startedAt = f.endsAt - f.minutes * MIN;
  return base({
    ...common, kind: "focus", title: f.title, text: `Focus · ${f.minutes} min`, countdownTo: f.endsAt,
    bar: { max: f.minutes, progress: Math.min(f.minutes, Math.max(0, Math.floor((nowMs - startedAt) / MIN))), segments: [{ length: f.minutes, color: null }], points: [], tracker: "timer", start: null, end: null },
    actions: [done, "pause", "plus5"], metrics: [{ label: "Focus", kind: "timer", value: f.endsAt }],
  });
}

const clock = (ms: number) => clockOf(ms);

function decide(s: AppState, nowMs: number, v: LiveInput, cursor: number): Decided {
  const focus = focusView(s, nowMs);
  if (focus) return focus;
  const ph = v.phase;
  if (ph.kind === "sleep") {
    return base({
      kind: "asleep", icon: "moon", title: "Sleeping", text: ph.label, chip: ph.untilMs ? clockOf(ph.untilMs) : "",
      metrics: ph.untilMs ? [{ label: "Alarm", kind: "time", value: clockOf(ph.untilMs) }] : [],
    });
  }
  if (ph.kind === "winddown") {
    return base({
      kind: "winddown", icon: "moon", title: "Wind down", text: ph.untilMs ? `Bed at ${clockOf(ph.untilMs)}` : "",
      countdownTo: ph.untilMs, actions: ["plan", "add"],
      metrics: ph.untilMs ? [{ label: "Bed", kind: "timer", value: ph.untilMs }] : undefined,
    });
  }
  if (ph.kind === "routine" && ph.routineId) {
    const routine = s.tasks.find((t) => t.id === ph.routineId);
    const morning = routine?.routine !== "evening";
    const steps = ph.total > 0;
    const stepMinutes = routine?.subtasks.find((x) => x.id === ph.stepId)?.minutes;
    const chip = steps ? `${Math.min(ph.done + 1, ph.total)}/${ph.total}` : "";
    return base({
      kind: "routine", icon: morning ? "sunrise" : "moon", taskId: ph.routineId, stepId: ph.stepId,
      title: morning ? "Morning routine" : "Evening routine",
      text: steps ? `${Math.min(ph.done + 1, ph.total)} of ${ph.total}${ph.stepTitle ? ` · ${ph.stepTitle}` : ""}` : "",
      chip,
      bar: steps ? plain({ max: ph.total, progress: ph.done, segments: Array.from({ length: ph.total }, () => ({ length: 1, color: null })), points: [] }) : null,
      actions: steps && ph.stepId ? (stepMinutes ? ["focus", "step", "add"] : ["step", "add"]) : ["done", "add"],
      actionLabels: stepMinutes ? { focus: `Start ${stepMinutes} min` } : undefined,
      metrics: steps ? [{ label: "Step", kind: "text", value: chip }, { label: "Left", kind: "int", value: ph.total - ph.done }] : undefined,
    });
  }
  if (inCheckWindow(s, nowMs)) {
    const p = planText(s, v);
    return base({
      kind: "plan", icon: "todo", title: "Plan tomorrow", text: p.text, bar: dayBar(s, v, nowMs), actions: p.left ? ["plan", "moveAll"] : ["plan"],
      metrics: [{ label: "Left", kind: "int", value: p.left }, { label: "Tomorrow", kind: "int", value: poolFor(s, addDays(v.day, 1)).length }],
    });
  }

  const byId = new Map(v.all.map((t) => [t.id, t]));
  for (const t of [...v.open, ...v.haunting]) byId.set(t.id, t);
  const ordered = v.queue.flatMap((id) => byId.get(id) ?? []);
  const shift = ordered.length ? ((cursor % ordered.length) + ordered.length) % ordered.length : 0;
  const queue = [...ordered.slice(shift), ...ordered.slice(0, shift)];
  const cur = queue[0];
  const meeting = timedEvents(v).filter((e) => e.start > nowMs && e.start - nowMs <= 60 * MIN).sort((a, b) => a.start - b.start)[0];
  const curFirst = cur && (v.overdue.some((o) => o.id === cur.id) || (cur.dueAt !== null && cur.dueAt <= (meeting?.start ?? 0)));
  if (meeting && !curFirst) {
    return base({
      kind: "event", icon: "calendar", title: meeting.title || "Event", text: `${clock(meeting.start)}–${clock(meeting.end)}`,
      countdownTo: meeting.start, bar: dayBar(s, v, nowMs), next: queue.slice(0, 3).map(label), actions: ["add"],
      metrics: [{ label: "Starts", kind: "timer", value: meeting.start }, { label: "Left", kind: "int", value: v.open.length + v.overdue.length }],
    });
  }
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
        bar: { max: 60, progress: 60 - mins, segments: [{ length: 60, color: cur.color }], points: [{ at: 60, color: cur.color }], tracker: "clock", start: null, end: "clock" },
        actions: withNext(["done", "snooze"]),
        metrics: [{ label: "In", kind: "timer", value: cur.dueAt }, { label: "Left", kind: "int", value: v.open.length + v.overdue.length }, { label: "Done", kind: "int", value: v.progress.done }],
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
    chip: `${count} left`, actions: more ? ["done", "focus", "next"] : ["done", "focus", "add"],
  });
}
