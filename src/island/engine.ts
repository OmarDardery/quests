/**
 * The app's engine as the floating island uses it. Bundled on its own (vite.island.config.ts) and run by the
 * Android plugin in a JavaScript sandbox, so the island and the app share one set of rules.
 * Everything here is plain data in, plain data out.
 */
import { AppState, DayPhase, Focus, DialModel, DisruptionKind, IslandSettings, NotificationSchedule, QueuedAction, Repeat, TaskFocus, UpsertTaskPayload } from "../types/quests";
import {
  addShared, applyQueue, completeTask, deleteTask, disrupt, toggleSubtask, uncompleteTask, undoDisruption, upsertTask, type ActionResult,
} from "../engine/actions";
import { addDays, daysBetween, instantInCycle, parseDay } from "../engine/dates";
import { byTime, disruptionOn, isDoneOn, isRepeating, overdue, poolFor, progressFor, today, undated } from "../engine/progress";
import { applyRollover } from "../engine/rollover";
import { describeRepeat } from "../engine/schedule";
import { parseQuick } from "../engine/quickParse";
import { buildSchedule, islandSettings } from "../engine/notifications";
import { LIST_COLORS, NO_LIST_COLOR } from "../engine/seed";
import { DISRUPT_NAMES, disruptionLabel, phaseAt, sleepConflict } from "../engine/planner";
import { arcWindow, dialFor } from "../engine/dial";
import { toggleNoteLine } from "../engine/notes";
import { hauntAge, haunting, hauntTier, pillOrder, type HauntTier } from "../engine/haunt";
import type { Task } from "../types/quests";
import { liveFor, type CalEvent, type LiveView } from "./live";

export type { CalEvent };
import { markPlanned, moveTask, planTomorrow, setTaskTime } from "../engine/plan";
import { addFocus, pauseFocus, resumeFocus, startFocus, stopFocus } from "../engine/focus";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export interface IslandTask {
  id: string;
  title: string;
  listId: string | null;
  listName: string;
  color: string;
  date: string | null;
  dateLabel: string;
  time: string | null;
  /** When it is due on the day it is shown for (ms), if it has a time. */
  dueAt: number | null;
  repeat: Repeat | null;
  repeatLabel: string;
  subtasks: { id: string; title: string; done: boolean }[];
  /** Linked notes; "- [ ]" lines are checklist items. */
  notes: { id: string; title: string; body: string }[];
  /** Days it has been haunting and how loud that is; null if it isn't. */
  haunt: { age: number; tier: HauntTier } | null;
  /** The task's focus length and phone mode, if set. */
  focus: TaskFocus | null;
  done: boolean;
}

export interface IslandView {
  day: string;
  dateLabel: string;
  progress: { done: number; total: number; percent: number };
  /** First task in [queue]: what the pill shows and swipes act on. */
  current: string | null;
  /** Ids of the tasks the pill steps through, in order. */
  queue: string[];
  overdue: IslandTask[];
  open: IslandTask[];
  done: IslandTask[];
  lists: { id: string; name: string; color: string; count: number }[];
  /** The 7 days after today, every one of them (some may be empty). */
  upcoming: { day: string; label: string; tasks: IslandTask[] }[];
  /** Open one-offs with no date. */
  undated: IslandTask[];
  /** Open haunting tasks, oldest first. */
  haunting: IslandTask[];
  /** Every task, for list views and search. Finished one-offs and repeats done today are marked done. */
  all: IslandTask[];
  settings: IslandSettings;
  phase: DayPhase;
  /** The panel's mini dial: now −2 h to now +4 h. */
  dial: DialModel;
  /** Disrupt today for today, if any, with its card text. */
  disruption: { kind: DisruptionKind; label: string } | null;
  /** The running or paused focus session. */
  focus: Focus | null;
  /** "Out till" for Disrupt today: two hours after the next full hour, "23:59" at the latest. */
  outUntil: string;
  /** Plan tomorrow, for the panel. [due] once the evening check time has come (21:00 if it's off). */
  plan: { tomorrow: string; label: string; due: boolean; planned: IslandTask[]; leftover: IslandTask[]; haunting: IslandTask[] };
  /** What the Live Update shows. */
  live: LiveView;
}

export type IslandAction =
  | { type: "complete" | "uncomplete" | "delete"; id: string }
  | { type: "subtask"; id: string; itemId: string }
  | { type: "add"; text: string; date?: string | null }
  | { type: "update"; task: UpsertTaskPayload }
  | { type: "queue"; queue: QueuedAction[] }
  | { type: "postpone" | "planned" }
  | { type: "share"; text: string; subject?: string }
  | { type: "refresh" }
  | { type: "disrupt"; kind: DisruptionKind; at?: string | null; lateBy?: number; moveAlarm?: boolean }
  | { type: "undisrupt" }
  | { type: "noteTick"; noteId: string; line: number }
  | { type: "snooze"; id: string; minutes: number }
  | { type: "tomorrow" | "later"; id: string }
  | { type: "setTime"; id: string; time: string | null }
  | { type: "focus"; id: string; stepId?: string | null; minutes?: number }
  | { type: "focusPause" | "focusResume" | "focusStop" }
  | { type: "focusAdd"; minutes: number };

export interface IslandResult {
  state: AppState;
  schedule: NotificationSchedule;
  message?: string;
  error?: string;
}

export interface ParsedChips {
  title: string;
  date: string | null;
  dateLabel: string;
  time: string | null;
  repeat: Repeat | null;
  repeatLabel: string | null;
  listId: string | null;
  listName: string | null;
  listColor: string | null;
  /** The time falls during sleep (day planner). */
  sleep: { from: string; to: string; suggest: { date: string; time: string } } | null;
}

/** "Wednesday, Dec 16" */
function longDate(day: string): string {
  const d = parseDay(day);
  return `${WEEKDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

/** Today / Tomorrow / Yesterday / weekday this week / "Dec 20" / "No date". */
function relativeDay(day: string | null, from: string): string {
  if (!day) return "No date";
  const n = daysBetween(from, day);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  const d = parseDay(day);
  if (n > 1 && n < 7) return WEEKDAYS[d.getDay()];
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

function outUntil(now: Date): string {
  const h = now.getHours() + (now.getMinutes() || now.getSeconds() ? 1 : 0) + 2;
  return h > 23 ? "23:59" : `${String(h).padStart(2, "0")}:00`;
}

export function view(state: AppState, nowMs: number, cursor = 0, events: CalEvent[] = []): IslandView {
  const s = structuredClone(state);
  const now = new Date(nowMs);
  applyRollover(s, now);
  const day = today(s, now);
  const lists = new Map(s.lists.map((l) => [l.id, l]));
  const notes = new Map(s.notes.map((n) => [n.id, { id: n.id, title: n.title, body: n.body }]));
  const shape = (t: Task, doneOn: string, timed = true): IslandTask => {
    const l = t.listId ? lists.get(t.listId) : undefined;
    return {
      id: t.id,
      title: t.title,
      listId: t.listId,
      listName: l?.name ?? "",
      color: l ? LIST_COLORS[l.color] : NO_LIST_COLOR,
      date: t.date,
      dateLabel: relativeDay(t.date, day),
      time: t.time,
      dueAt: timed && t.time ? instantInCycle(doneOn, t.time, s.settings.dailyResetHour) : null,
      repeat: t.repeat,
      repeatLabel: t.repeat ? describeRepeat(t.repeat, t.date) : "",
      subtasks: t.subtasks.map((c) => ({ id: c.id, title: c.title, done: c.done })),
      notes: t.noteIds.flatMap((id) => notes.get(id) ?? []),
      haunt: t.haunt && !t.date && !t.repeat ? { age: hauntAge(t, day), tier: hauntTier(hauntAge(t, day)) } : null,
      focus: t.focus ?? null,
      done: isDoneOn(t, doneOn),
    };
  };
  const pool = poolFor(s, day).sort(byTime).map((t) => shape(t, day));
  const late = overdue(s, now).map((t) => shape(t, day, false));
  const open = pool.filter((t) => !t.done);
  const p = progressFor(s, day);
  const queue = pillOrder(s, nowMs).map((t) => t.id);
  const v: Omit<IslandView, "live"> = {
    day,
    dateLabel: longDate(day),
    progress: { done: p.done, total: p.total, percent: p.percent },
    current: queue[0] ?? null,
    queue,
    overdue: late,
    open,
    done: pool.filter((t) => t.done),
    lists: s.lists.map((l) => ({
      id: l.id,
      name: l.name,
      color: LIST_COLORS[l.color],
      count: s.tasks.filter((t) => t.listId === l.id && !(isRepeating(t) ? isDoneOn(t, day) : t.completedAt)).length,
    })),
    upcoming: Array.from({ length: 7 }, (_, i) => {
      const d = addDays(day, i + 1);
      return { day: d, label: i === 0 ? "Tomorrow" : longDate(d), tasks: poolFor(s, d).sort(byTime).map((t) => shape(t, d)) };
    }),
    undated: undated(s).sort(byTime).map((t) => shape(t, day, false)),
    haunting: haunting(s).map((t) => shape(t, day, false)),
    all: [...s.tasks].sort(byTime).map((t) => shape(t, day, false)),
    settings: islandSettings(s),
    phase: phaseAt(s, nowMs),
    dial: dialFor(s, nowMs, arcWindow(nowMs).from, arcWindow(nowMs).to),
    disruption: (() => {
      const d = disruptionOn(s, day);
      return d ? { kind: d.kind, label: disruptionLabel(d) } : null;
    })(),
    focus: s.focus ?? null,
    outUntil: outUntil(now),
    plan: (() => {
      const p = planTomorrow(s, now);
      const set = s.settings;
      const check = instantInCycle(day, set.checkEnabled ? set.checkTime : "21:00", set.dailyResetHour);
      return {
        tomorrow: p.tomorrow,
        label: longDate(p.tomorrow),
        due: check !== null && nowMs >= check && s.plannedOn !== day,
        planned: p.planned.map((t) => shape(t, p.tomorrow)),
        leftover: p.leftover.map((t) => shape(t, day, false)),
        haunting: p.haunting.map((t) => shape(t, day, false)),
      };
    })(),
  };
  return { ...v, live: liveFor(s, nowMs, { ...v, events }, cursor) };
}

export function parse(text: string, state: AppState, nowMs: number): ParsedChips {
  const day = today(state, new Date(nowMs));
  const p = parseQuick(text, day, state.lists);
  const l = p.listId ? state.lists.find((x) => x.id === p.listId) : undefined;
  const date = p.date ?? (p.repeat ? null : day);
  return {
    title: p.title,
    date,
    dateLabel: p.repeat && !p.date ? "From today" : relativeDay(date, day),
    time: p.time,
    repeat: p.repeat,
    repeatLabel: p.repeat ? describeRepeat(p.repeat, p.date ?? day) : null,
    listId: l?.id ?? null,
    listName: l?.name ?? null,
    listColor: l ? LIST_COLORS[l.color] : null,
    sleep: p.time ? sleepConflict(state, date ?? day, p.time) : null,
  };
}

const MESSAGES: Record<IslandAction["type"], string | undefined> = {
  complete: "Done", uncomplete: "Undone", subtask: undefined, add: "Added", update: "Saved", delete: "Deleted",
  queue: undefined, refresh: undefined, postpone: undefined, share: "Added", disrupt: undefined, undisrupt: "Back to normal", noteTick: undefined,
  snooze: undefined, tomorrow: "Moved to tomorrow", later: "No date", setTime: undefined, planned: "Tomorrow's planned",
  focus: undefined, focusPause: "Paused", focusResume: "Resumed", focusStop: "Focus stopped", focusAdd: undefined,
};

/** Start, pause, resume, extend or stop the focus session; null for other actions. */
function focusAct(base: AppState, nowMs: number, a: IslandAction): { state: AppState; message?: string } | null {
  switch (a.type) {
    case "focus": {
      const state = startFocus(base, nowMs, a.id, a.stepId ?? null, a.minutes);
      return { state, message: `Focus · ${state.focus?.minutes} min` };
    }
    case "focusPause": return { state: pauseFocus(base, nowMs), message: MESSAGES.focusPause };
    case "focusResume": return { state: resumeFocus(base, nowMs), message: MESSAGES.focusResume };
    case "focusAdd": return { state: addFocus(base, nowMs, a.minutes), message: `+${a.minutes} min` };
    case "focusStop": return { state: stopFocus(base), message: MESSAGES.focusStop };
    default: return null;
  }
}

export function act(state: AppState, nowMs: number, a: IslandAction): IslandResult {
  const now = new Date(nowMs);
  const base = structuredClone(state);
  applyRollover(base, now);
  try {
    const focused = focusAct(base, nowMs, a);
    if (focused) return { state: focused.state, schedule: buildSchedule(focused.state, now), message: focused.message };
    let r: ActionResult;
    switch (a.type) {
      case "complete": r = completeTask(base, now, a.id); break;
      case "uncomplete": r = uncompleteTask(base, now, a.id); break;
      case "subtask": r = toggleSubtask(base, now, a.id, a.itemId); break;
      case "delete": r = deleteTask(base, now, a.id); break;
      case "queue": r = applyQueue(base, now, a.queue); break;
      case "refresh": r = { state: base, events: [] }; break;
      case "update": r = upsertTask(base, now, a.task); break;
      case "undisrupt": r = undoDisruption(base, now); break;
      case "noteTick": r = toggleNoteLine(base, now, a.noteId, a.line); break;
      case "tomorrow": r = moveTask(base, now, a.id, addDays(today(base, now), 1)); break;
      case "later": r = moveTask(base, now, a.id, null); break;
      case "planned": r = markPlanned(base, now); break;
      case "setTime": {
        r = setTaskTime(base, now, a.id, a.time);
        return { state: r.state, schedule: buildSchedule(r.state, now), message: a.time ?? "No time" };
      }
      case "snooze": {
        const t = base.tasks.find((x) => x.id === a.id);
        if (!t) throw new Error("Task not found");
        const at = new Date(Math.ceil((nowMs + a.minutes * 60_000) / 300_000) * 300_000);
        const time = `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`;
        const moved = isRepeating(t) ? base : moveTask(base, now, t.id, today(base, now)).state;
        r = setTaskTime(moved, now, t.id, time);
        return { state: r.state, schedule: buildSchedule(r.state, now), message: `Snoozed to ${time}` };
      }
      case "disrupt": {
        const d = disrupt(base, now, a);
        return { state: d.state, schedule: buildSchedule(d.state, now), message: DISRUPT_NAMES[a.kind] };
      }
      case "postpone": {
        const day = today(base, now);
        const tomorrow = addDays(day, 1);
        let moved = 0;
        for (const t of base.tasks) {
          if (isRepeating(t) || t.completedAt || !t.date || t.date > day) continue;
          t.date = tomorrow;
          moved += 1;
        }
        base.plannedOn = day;
        return {
          state: base,
          schedule: buildSchedule(base, now),
          message: moved ? `Moved ${moved} to tomorrow` : "Nothing to move",
        };
      }
      case "share": {
        const shared = addShared(base, now, a.text, a.subject);
        if (!shared.added) throw new Error("Nothing to add");
        return {
          state: shared.state,
          schedule: buildSchedule(shared.state, now),
          message: shared.added === 1 ? "Added" : `Added ${shared.added} tasks`,
        };
      }
      case "add": {
        const day = today(base, now);
        const p = parseQuick(a.text, a.date ?? day, base.lists);
        r = upsertTask(base, now, {
          id: null, title: p.title, listId: p.listId, date: p.date ?? (p.repeat ? null : a.date ?? day),
          time: p.time, repeat: p.repeat, subtasks: [],
        });
        break;
      }
      default:
        throw new Error(`Unknown action ${a.type}`);
    }
    const message = a.type === "complete" && r.events.includes("day-cleared") ? "Day cleared" : MESSAGES[a.type];
    return { state: r.state, schedule: buildSchedule(r.state, now), message };
  } catch (e) {
    return { state: base, schedule: buildSchedule(base, now), error: e instanceof Error ? e.message : String(e) };
  }
}

/** Single string entry point for the native side: JSON request in, JSON reply out. Never throws. */
export function call(json: string): string {
  try {
    const req = JSON.parse(json);
    switch (req.fn) {
      case "view": return JSON.stringify(view(req.state, req.now, req.cursor ?? 0, Array.isArray(req.events) ? req.events : []));
      case "parse": return JSON.stringify(parse(req.text, req.state, req.now));
      case "act": return JSON.stringify(act(req.state, req.now, req.action));
      case "conflict": return JSON.stringify({ sleep: sleepConflict(req.state, req.date, req.time) });
      case "tz": return JSON.stringify((req.probes as number[]).map((ms) => new Date(ms).getTimezoneOffset()));
      default: return JSON.stringify({ error: `Unknown call ${req.fn}` });
    }
  } catch (e) {
    return JSON.stringify({ error: e instanceof Error ? e.message : String(e) });
  }
}

