import { describe, expect, it } from "vitest";
import { act, view } from "./engine";
import { updateSettings } from "../engine/actions";
import { makeState, makeTask, oneOff } from "../engine/testUtils";
import type { AppState } from "../types/quests";

const at = (h: number, mi = 0, d = 16) => new Date(2026, 11, d, h, mi).getTime();
const NOON = at(12);
const live = (s: AppState, now = NOON) => view(s, now).live;

function planner(now = NOON) {
  const s = makeState(new Date(now));
  s.settings.planner.enabled = true;
  s.settings.checkEnabled = false;
  return updateSettings(s, new Date(now), s.settings, null).state;
}

describe("live: what the Live Update shows", () => {
  it("nothing due", () => {
    expect(live(makeState(new Date(NOON)))).toMatchObject({
      kind: "empty", icon: "todo", title: "Nothing due today", chip: "", actions: ["add"], bar: null, taskId: null,
    });
  });

  it("tasks left: current task, count chip, done/focus/next", () => {
    const s = makeState(new Date(NOON), [oneOff({ id: "a", title: "Dishes", date: "2026-12-16" }), oneOff({ id: "b", title: "Laundry", date: "2026-12-16" })]);
    expect(live(s)).toMatchObject({ kind: "left", icon: "todo", taskId: "a", title: "Dishes", chip: "2 left", actions: ["done", "focus", "next"] });
  });

  it("one task left has no next", () => {
    const s = makeState(new Date(NOON), [oneOff({ id: "a", title: "Dishes", date: "2026-12-16" })]);
    expect(live(s).actions).toEqual(["done", "focus", "add"]);
  });

  it("timed task within the hour counts down", () => {
    const s = makeState(new Date(NOON), [oneOff({ id: "a", title: "Call mum", date: "2026-12-16", time: "12:30" })]);
    const l = live(s);
    expect(l).toMatchObject({ kind: "soon", icon: "clock", taskId: "a", countdownTo: at(12, 30), actions: ["done", "snooze"] });
    expect(l.text).toContain("12:30");
    expect(l.bar).toMatchObject({ max: 60, progress: 30, points: [{ at: 60 }] });
  });

  it("past due today is late", () => {
    const s = makeState(new Date(NOON), [oneOff({ id: "a", title: "Call mum", date: "2026-12-16", time: "11:30" })]);
    expect(live(s)).toMatchObject({ kind: "late", icon: "late", chip: "30m late", countdownTo: null, actions: ["done", "snooze"] });
  });

  it("late over an hour shows hours", () => {
    const s = makeState(new Date(NOON), [oneOff({ id: "a", title: "Call mum", date: "2026-12-16", time: "09:15" })]);
    expect(live(s).chip).toBe("2h late");
  });

  it("overdue from another day offers tomorrow", () => {
    const s = makeState(new Date(NOON), [oneOff({ id: "o", title: "Old bill", date: "2026-12-10" })]);
    expect(live(s)).toMatchObject({ kind: "late", icon: "late", taskId: "o", chip: "Overdue", actions: ["done", "tomorrow"] });
  });

  it("a hot haunting task on top haunts", () => {
    const t = makeTask({ id: "h", title: "Fix the bike", date: null, repeat: null, haunt: { since: "2026-12-06", nudge: null } });
    const s = makeState(new Date(NOON), [t]);
    expect(live(s)).toMatchObject({ kind: "haunt", icon: "ghost", taskId: "h", text: "Haunting · 10 days", actions: ["done", "tomorrow"] });
  });

  it("all done", () => {
    const s = makeState(new Date(NOON), [oneOff({ id: "a", title: "Dishes", date: "2026-12-16" })]);
    const done = act(s, NOON, { type: "complete", id: "a" }).state;
    expect(live(done)).toMatchObject({ kind: "done", icon: "check", title: "All done", text: "1 of 1 done", chip: "Done", actions: ["add"] });
  });

  it("next lists up to 3 following tasks", () => {
    const s = makeState(new Date(NOON), [
      oneOff({ id: "a", title: "A", date: "2026-12-16" }), oneOff({ id: "b", title: "B", date: "2026-12-16", time: "18:00" }),
      oneOff({ id: "c", title: "C", date: "2026-12-16", time: "19:00" }), oneOff({ id: "d", title: "D", date: "2026-12-16", time: "20:00" }),
      oneOff({ id: "e", title: "E", date: "2026-12-16", time: "21:00" }),
    ]);
    const l = live(s);
    expect(l.taskId).toBe("b");
    expect(l.next).toEqual(["19:00 C", "20:00 D", "21:00 E"]);
  });

  it("bar: one segment per task, done first, with the planner off", () => {
    const s = makeState(new Date(NOON), [oneOff({ id: "a", title: "A", date: "2026-12-16" }), oneOff({ id: "b", title: "B", date: "2026-12-16" })]);
    const l = live(act(s, NOON, { type: "complete", id: "b" }).state);
    expect(l.bar).toMatchObject({ max: 2, progress: 1, points: [] });
    expect(l.bar?.segments).toHaveLength(2);
  });

  it("bar: the day from wake to bed with timed tasks as points, planner on", () => {
    const s = planner();
    s.tasks.push(oneOff({ id: "a", title: "Gym", date: "2026-12-16", time: "09:00" }), oneOff({ id: "b", title: "Cook", date: "2026-12-16", time: "18:00" }));
    const l = live(s);
    expect(l.bar).toMatchObject({ max: 960, progress: 300 });
    expect(l.bar?.points.map((p) => p.at)).toEqual([120, 660]);
  });

  it("morning routine: step chip, step action, a segment per step", () => {
    const s = planner(at(7, 10));
    const l = live(s, at(7, 10));
    expect(l).toMatchObject({ kind: "routine", icon: "sunrise", title: "Morning routine", chip: "1/4", actions: ["step", "add"] });
    expect(l.text).toContain("Water");
    expect(l.bar).toMatchObject({ max: 4, progress: 0 });
    expect(l.taskId).not.toBeNull();
  });

  it("wind-down counts down to bed and offers planning", () => {
    const s = planner(at(22, 40));
    s.settings.planner.eveningRoutine = false;
    s.tasks = s.tasks.filter((t) => t.routine !== "evening");
    const l = live(s, at(22, 40));
    expect(l).toMatchObject({ kind: "winddown", icon: "moon", title: "Wind down", countdownTo: at(23), actions: ["plan", "add"] });
  });

  it("asleep shows the alarm", () => {
    const s = planner(at(2, 0, 17));
    s.settings.planner.alarm.enabled = true;
    expect(live(s, at(2, 0, 17))).toMatchObject({ kind: "asleep", icon: "moon", chip: "07:00", actions: [] });
  });

  it("evening check time: plan tomorrow", () => {
    const s = makeState(new Date(NOON), [oneOff({ id: "a", title: "Dishes", date: "2026-12-16" }), oneOff({ id: "t", title: "Gym", date: "2026-12-17" })]);
    s.settings.checkEnabled = true;
    s.settings.checkTime = "21:00";
    expect(live(s, at(21, 5))).toMatchObject({ kind: "plan", title: "Plan tomorrow", text: "1 left today · 1 on tomorrow", actions: ["plan", "moveAll"] });
    expect(live(s, at(20, 55)).kind).toBe("left");
  });

  it("evening check with today done: plan only", () => {
    const s = makeState(new Date(NOON), [oneOff({ id: "t", title: "Gym", date: "2026-12-17" })]);
    s.settings.checkEnabled = true;
    s.settings.checkTime = "21:00";
    expect(live(s, at(21, 5))).toMatchObject({ kind: "plan", text: "Today's done · 1 on tomorrow", actions: ["plan"] });
  });
});

describe("live: next and refresh", () => {
  it("cursor steps to the next task in the queue", () => {
    const s = makeState(new Date(NOON), [oneOff({ id: "a", title: "A", date: "2026-12-16" }), oneOff({ id: "b", title: "B", date: "2026-12-16" })]);
    expect(view(s, NOON, 1).live.taskId).toBe("b");
    expect(view(s, NOON, 2).live.taskId).toBe("a");
  });

  it("refreshes when a timed task comes within the hour", () => {
    const s = makeState(new Date(NOON), [oneOff({ id: "a", title: "Call", date: "2026-12-16", time: "15:00" })]);
    expect(live(s).refreshAt).toBe(at(14));
  });

  it("refreshes at the task's time while counting down", () => {
    const s = makeState(new Date(NOON), [oneOff({ id: "a", title: "Call", date: "2026-12-16", time: "12:30" })]);
    expect(live(s).refreshAt).toBe(at(12, 30));
  });

  it("refreshes every 5 minutes while late", () => {
    const s = makeState(new Date(NOON), [oneOff({ id: "a", title: "Call", date: "2026-12-16", time: "11:30" })]);
    expect(live(s).refreshAt).toBe(NOON + 5 * 60_000);
  });

  it("refreshes at the evening check", () => {
    const s = makeState(new Date(NOON), [oneOff({ id: "a", title: "Dishes", date: "2026-12-16" })]);
    s.settings.checkEnabled = true;
    s.settings.checkTime = "21:00";
    expect(live(s).refreshAt).toBe(at(21));
  });

  it("nothing timed and no check: no refresh", () => {
    const s = makeState(new Date(NOON), [oneOff({ id: "a", title: "Dishes", date: "2026-12-16" })]);
    s.settings.checkEnabled = false;
    expect(live(s).refreshAt).toBeNull();
  });
});

describe("live actions", () => {
  it("snooze moves a task to now + minutes, rounded up to 5", () => {
    const s = makeState(new Date(NOON), [oneOff({ id: "a", title: "Call", date: "2026-12-16", time: "11:30" })]);
    const r = act(s, at(12, 2), { type: "snooze", id: "a", minutes: 15 });
    expect(r.error).toBeUndefined();
    expect(r.state.tasks[0]).toMatchObject({ date: "2026-12-16", time: "12:20" });
    expect(r.message).toBe("Snoozed to 12:20");
  });

  it("tomorrow moves a one-off to tomorrow and ends its haunt", () => {
    const t = makeTask({ id: "h", title: "Fix the bike", date: null, repeat: null, haunt: { since: "2026-12-06", nudge: null } });
    const r = act(makeState(new Date(NOON), [t]), NOON, { type: "tomorrow", id: "h" });
    expect(r.state.tasks[0]).toMatchObject({ date: "2026-12-17", haunt: null });
    expect(r.message).toBe("Moved to tomorrow");
  });
});
