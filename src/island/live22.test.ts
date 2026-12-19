import { describe, expect, it } from "vitest";
import { act, call, view, type CalEvent } from "./engine";
import { updateSettings } from "../engine/actions";
import { makeState, oneOff } from "../engine/testUtils";
import type { AppState } from "../types/quests";

const at = (h: number, mi = 0, d = 16) => new Date(2026, 11, d, h, mi).getTime();
const NOON = at(12);
const MIN = 60_000;
const live = (s: AppState, now = NOON, events: CalEvent[] = []) => view(s, now, 0, events).live;
const today = (id: string, title: string, time: string | null = null) => oneOff({ id, title, date: "2026-12-16", time });

function planner(now = NOON) {
  const s = makeState(new Date(now));
  s.settings.planner.enabled = true;
  s.settings.checkEnabled = false;
  return updateSettings(s, new Date(now), s.settings, null).state;
}

function withSteps(now: number, minutes: (number | undefined)[]) {
  const s = planner(now);
  const r = s.tasks.find((t) => t.routine === "morning")!;
  r.subtasks = r.subtasks.slice(0, minutes.length).map((st, i) => ({ ...st, minutes: minutes[i] }));
  return { s, r };
}

describe("focus actions", () => {
  it("starts a focus session for the settings' length", () => {
    const s = makeState(new Date(NOON), [today("a", "Write report")]);
    const r = act(s, NOON, { type: "focus", id: "a" });
    expect(r.error).toBeUndefined();
    expect(r.state.focus).toEqual({ taskId: "a", stepId: null, title: "Write report", minutes: 25, endsAt: NOON + 25 * MIN, pausedLeft: null });
    expect(r.message).toBe("Focus · 25 min");
  });

  it("uses the chosen length, or the given minutes", () => {
    const s = makeState(new Date(NOON), [today("a", "Write report")]);
    s.settings.live.focusMinutes = 45;
    expect(act(s, NOON, { type: "focus", id: "a" }).state.focus?.endsAt).toBe(NOON + 45 * MIN);
    expect(act(s, NOON, { type: "focus", id: "a", minutes: 10 }).state.focus?.endsAt).toBe(NOON + 10 * MIN);
  });

  it("pauses, resumes and adds time", () => {
    const s = act(makeState(new Date(NOON), [today("a", "Write")]), NOON, { type: "focus", id: "a" }).state;
    const paused = act(s, NOON + 10 * MIN, { type: "focusPause" }).state;
    expect(paused.focus).toMatchObject({ endsAt: null, pausedLeft: 15 * MIN });
    expect(act(paused, NOON + 12 * MIN, { type: "focusAdd", minutes: 5 }).state.focus).toMatchObject({ endsAt: null, pausedLeft: 20 * MIN });
    const resumed = act(paused, NOON + 20 * MIN, { type: "focusResume" }).state;
    expect(resumed.focus).toMatchObject({ endsAt: NOON + 35 * MIN, pausedLeft: null });
    expect(act(resumed, NOON, { type: "focusAdd", minutes: 5 }).state.focus?.endsAt).toBe(NOON + 40 * MIN);
  });

  it("adding time after it ended starts from now", () => {
    const s = act(makeState(new Date(NOON), [today("a", "Write")]), NOON, { type: "focus", id: "a" }).state;
    expect(act(s, NOON + 30 * MIN, { type: "focusAdd", minutes: 5 }).state.focus?.endsAt).toBe(NOON + 35 * MIN);
  });

  it("stop ends it; finishing the task ends it", () => {
    const s = act(makeState(new Date(NOON), [today("a", "Write")]), NOON, { type: "focus", id: "a" }).state;
    const stopped = act(s, NOON, { type: "focusStop" });
    expect(stopped.state.focus).toBeNull();
    expect(stopped.message).toBe("Focus stopped");
    expect(act(s, NOON, { type: "complete", id: "a" }).state.focus).toBeNull();
  });

  it("an unknown task is an error", () => {
    const r = act(makeState(new Date(NOON)), NOON, { type: "focus", id: "nope" });
    expect(r.error).toBeTruthy();
    expect(r.state.focus).toBeNull();
  });

  it("a timed routine step runs for its minutes and chains to the next timed step", () => {
    const now = at(7, 10);
    const { s, r } = withSteps(now, [2, 5, undefined]);
    const [a, b] = r.subtasks;
    const started = act(s, now, { type: "focus", id: r.id, stepId: a.id });
    expect(started.state.focus).toMatchObject({ taskId: r.id, stepId: a.id, title: a.title, minutes: 2, endsAt: now + 2 * MIN });
    const next = act(started.state, now + MIN, { type: "subtask", id: r.id, itemId: a.id });
    expect(next.state.focus).toMatchObject({ stepId: b.id, minutes: 5, endsAt: now + 6 * MIN });
    const last = act(next.state, now + 2 * MIN, { type: "subtask", id: r.id, itemId: b.id });
    expect(last.state.focus).toBeNull();
  });
});

describe("focus in the Live Update", () => {
  const running = () => act(makeState(new Date(NOON), [today("a", "Write report"), today("b", "Cook")]), NOON, { type: "focus", id: "a" }).state;

  it("running: timer, countdown, pause and +5", () => {
    const l = live(running(), NOON + 7 * MIN);
    expect(l).toMatchObject({
      kind: "focus", icon: "timer", taskId: "a", title: "Write report", countdownTo: NOON + 25 * MIN, promoted: true,
      actions: ["done", "pause", "plus5"],
    });
    expect(l.bar).toMatchObject({ max: 25, progress: 7, tracker: "timer" });
    expect(l.metrics[0]).toEqual({ label: "Focus", kind: "timer", value: NOON + 25 * MIN });
    expect(l.refreshAt).toBe(NOON + 25 * MIN);
  });

  it("paused", () => {
    const s = act(running(), NOON + 10 * MIN, { type: "focusPause" }).state;
    const l = live(s, NOON + 11 * MIN);
    expect(l).toMatchObject({ kind: "focusPaused", chip: "Paused", countdownTo: null, actions: ["resume", "done", "stop"] });
    expect(l.metrics[0]).toEqual({ label: "Focus", kind: "paused", value: 15 * MIN });
  });

  it("time's up", () => {
    const l = live(running(), NOON + 26 * MIN);
    expect(l).toMatchObject({ kind: "focusEnd", icon: "timer", title: "Time's up", text: "Write report", actions: ["done", "plus5", "stop"] });
  });

  it("a step's time's up offers the step", () => {
    const now = at(7, 10);
    const { s, r } = withSteps(now, [2, 5]);
    const f = act(s, now, { type: "focus", id: r.id, stepId: r.subtasks[0].id }).state;
    expect(live(f, now + 3 * MIN).actions).toEqual(["step", "plus5", "stop"]);
  });

  it("a timed step not started offers Start", () => {
    const now = at(7, 10);
    const { s } = withSteps(now, [3, 5]);
    const l = live(s, now);
    expect(l.actions).toEqual(["focus", "step", "add"]);
    expect(l.actionLabels.focus).toBe("Start 3 min");
  });
});

describe("Live Update details", () => {
  it("tasks left offer focus", () => {
    const two = makeState(new Date(NOON), [today("a", "Dishes"), today("b", "Laundry")]);
    expect(live(two).actions).toEqual(["done", "focus", "next"]);
    expect(live(two).actionLabels.focus).toBe("Focus 25m");
    const one = makeState(new Date(NOON), [today("a", "Dishes")]);
    expect(live(one).actions).toEqual(["done", "focus", "add"]);
  });

  it("promoted only when it matters, unless always", () => {
    const left = makeState(new Date(NOON), [today("a", "Dishes")]);
    expect(live(left).promoted).toBe(false);
    left.settings.live.promote = "always";
    expect(live(left).promoted).toBe(true);
    const soon = makeState(new Date(NOON), [today("a", "Call", "12:30")]);
    expect(live(soon).promoted).toBe(true);
    const empty = makeState(new Date(NOON));
    empty.settings.live.promote = "always";
    expect(live(empty).promoted).toBe(false);
  });

  it("asleep isn't promoted when it matters", () => {
    const s = planner(at(2, 0, 17));
    expect(live(s, at(2, 0, 17)).promoted).toBe(false);
  });

  it("summary for the lock screen", () => {
    expect(live(makeState(new Date(NOON), [today("a", "A"), today("b", "B")])).summary).toBe("2 left today");
    expect(live(makeState(new Date(NOON))).summary).toBe("Nothing due today");
  });

  it("metrics: left, done, next", () => {
    const s = makeState(new Date(NOON), [today("a", "Dishes"), today("b", "Cook", "18:00")]);
    const l = live(s);
    expect(l.metrics).toEqual([
      { label: "Left", kind: "int", value: 2 },
      { label: "Done", kind: "int", value: 0 },
      { label: "Next", kind: "time", value: "18:00" },
    ]);
    expect(l.critical).toBe(0);
  });

  it("metrics: countdown first when soon; alarm when asleep", () => {
    const s = makeState(new Date(NOON), [today("a", "Call", "12:30")]);
    expect(live(s).metrics[0]).toEqual({ label: "In", kind: "timer", value: at(12, 30) });
    const night = planner(at(2, 0, 17));
    night.settings.planner.alarm.enabled = true;
    expect(live(night, at(2, 0, 17)).metrics).toEqual([{ label: "Alarm", kind: "time", value: "07:00" }]);
  });

  it("bar markers: sun across the day, clock for a countdown", () => {
    const s = planner();
    s.tasks.push(today("a", "Gym", "18:00"));
    expect(live(s).bar).toMatchObject({ tracker: "sun", start: "sunrise", end: "moon" });
    const soon = makeState(new Date(NOON), [today("a", "Call", "12:30")]);
    expect(live(soon).bar).toMatchObject({ tracker: "clock", start: null, end: "clock" });
    const count = makeState(new Date(NOON), [today("a", "Dishes")]);
    expect(live(count).bar).toMatchObject({ tracker: null });
  });

  it("quick picks: your most finished titles that aren't open today", () => {
    const s = makeState(new Date(NOON), [today("m", "Milk")]);
    const log = (title: string, n: number) => Array.from({ length: n }, (_, i) => ({ day: "2026-12-10", taskId: `${title}${i}`, title, listId: null, at: "2026-12-10T10:00:00.000Z" }));
    s.log = [...log("Call mum", 1), ...log("Gym", 3), ...log("Milk", 2)];
    expect(live(s).suggestions).toEqual(["Gym", "Call mum"]);
  });
});

describe("calendar events", () => {
  const standup: CalEvent = { title: "Standup", start: at(12, 20), end: at(12, 35), allDay: false };

  it("a meeting within the hour counts down", () => {
    const l = live(makeState(new Date(NOON), [today("a", "Dishes")]), NOON, [standup]);
    expect(l).toMatchObject({ kind: "event", icon: "calendar", title: "Standup", text: "12:20–12:35", countdownTo: at(12, 20), promoted: true });
    expect(l.metrics[0]).toEqual({ label: "Starts", kind: "timer", value: at(12, 20) });
  });

  it("a task due before the meeting comes first", () => {
    const l = live(makeState(new Date(NOON), [today("a", "Call", "12:10")]), NOON, [standup]);
    expect(l.kind).toBe("soon");
  });

  it("all-day and ongoing events don't take over", () => {
    const allDay: CalEvent = { title: "Holiday", start: at(0), end: at(0, 0, 17), allDay: true };
    const ongoing: CalEvent = { title: "Workshop", start: at(11, 30), end: at(13), allDay: false };
    expect(live(makeState(new Date(NOON), [today("a", "Dishes")]), NOON, [allDay, ongoing]).kind).toBe("left");
  });

  it("events are grey blocks on the timeline, even with the planner off", () => {
    const l = live(makeState(new Date(NOON), [today("a", "Dishes")]), NOON, [standup]);
    expect(l.bar?.max).toBe(960);
    expect(l.bar?.segments.map((x) => x.length)).toEqual([320, 15, 625]);
    expect(l.bar?.segments[1].color).not.toBeNull();
    const planned = planner();
    planned.tasks.push(today("a", "Dishes"));
    expect(live(planned, NOON, [standup]).bar?.segments).toHaveLength(3);
  });

  it("refreshes an hour before a meeting", () => {
    const later: CalEvent = { title: "Review", start: at(15), end: at(16), allDay: false };
    const s = makeState(new Date(NOON), [today("a", "Dishes")]);
    s.settings.checkEnabled = false;
    expect(live(s, NOON, [later]).refreshAt).toBe(at(14));
  });

  it("the native side passes events through view", () => {
    const s = makeState(new Date(NOON), [today("a", "Dishes")]);
    const out = JSON.parse(call(JSON.stringify({ fn: "view", state: s, now: NOON, cursor: 0, events: [standup] })));
    expect(out.live.kind).toBe("event");
  });
});

