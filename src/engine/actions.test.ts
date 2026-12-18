import { describe, expect, it } from "vitest";
import { addShared, applyQueue, completeTask, disrupt, undoDisruption, updateSettings, deleteList, toggleSubtask, uncompleteTask, upsertList, upsertTask } from "./actions";
import { makeState, makeTask, oneOff } from "./testUtils";
import { byTime, poolFor, progressFor } from "./progress";

const NOW = new Date(2026, 11, 18, 12, 0);
const base = { id: null, notes: "", listId: null, date: null, time: null, repeat: null, subtasks: [] };

describe("tasks", () => {
  it("completes, reports a cleared day, and undoes", () => {
    const s = makeState(NOW, [makeTask({ id: "a" })]);
    const r = completeTask(s, NOW, "a");
    expect(r.events).toEqual(["done", "day-cleared"]);
    expect(r.state.tasks[0].completedDay).toBe("2026-12-18");
    expect(r.state.profile.totalDone).toBe(1);
    const u = uncompleteTask(r.state, NOW, "a");
    expect(u.state.tasks[0].completedAt).toBeNull();
    expect(u.state.profile.totalDone).toBe(0);
  });
  it("refuses to complete twice", () => {
    const s = completeTask(makeState(NOW, [oneOff({ id: "a" })]), NOW, "a").state;
    expect(() => completeTask(s, NOW, "a")).toThrow();
  });
  it("finishes a task when its last subtask is ticked", () => {
    const s = makeState(NOW, [oneOff({ id: "a", subtasks: [{ id: "c", title: "x", done: false }] })]);
    expect(toggleSubtask(s, NOW, "a", "c").events).toContain("done");
  });
  it("gives repeating tasks a start date and cleans the rule", () => {
    const r = upsertTask(makeState(NOW), NOW, { ...base, title: " Gym ", repeat: { every: 0, unit: "week", weekdays: [3, 1, 1, 9] } });
    expect(r.state.tasks[0]).toMatchObject({ title: "Gym", date: "2026-12-18", repeat: { every: 1, unit: "week", weekdays: [1, 3] } });
  });
  it("drops invalid times and unknown lists", () => {
    const r = upsertTask(makeState(NOW), NOW, { ...base, title: "A", time: "25:00", listId: "nope" });
    expect(r.state.tasks[0]).toMatchObject({ time: null, listId: null });
  });
  it("keeps subtask progress when editing", () => {
    const s = makeState(NOW, [oneOff({ id: "a", subtasks: [{ id: "c", title: "x", done: true }] })]);
    const r = upsertTask(s, NOW, { ...base, id: "a", title: "A", subtasks: ["x", "y"] });
    expect(r.state.tasks[0].subtasks.map((c) => [c.title, c.done])).toEqual([["x", true], ["y", false]]);
  });
});

describe("lists", () => {
  it("adds and deletes a list with or without its tasks", () => {
    let s = upsertList(makeState(NOW), NOW, { id: null, name: "Chores", color: "orange", icon: "home" }).state;
    const id = s.lists[0].id;
    s = { ...s, tasks: [oneOff({ id: "a", listId: id })] };
    expect(deleteList(s, NOW, id).state.tasks).toHaveLength(0);
    expect(deleteList(s, NOW, id, true).state.tasks[0].listId).toBeNull();
  });
});

describe("applyQueue", () => {
  it("applies notification actions on their own day and settles the streak", () => {
    const s = makeState(new Date(2026, 11, 16, 12), [makeTask({ id: "a", date: "2026-12-16" })]);
    const r = applyQueue(s, NOW, [
      { type: "done", taskId: "a", day: "2026-12-16", title: "", atMillis: new Date(2026, 11, 16, 18).getTime() },
      { type: "done", taskId: "a", day: "2026-12-17", title: "", atMillis: new Date(2026, 11, 17, 9).getTime() },
      { type: "add", taskId: "q-1", day: "2026-12-18", title: "Buy milk", atMillis: new Date(2026, 11, 18, 8).getTime() },
      { type: "done", taskId: "gone", day: "2026-12-18", title: "", atMillis: new Date(2026, 11, 18, 9).getTime() },
    ]);
    expect(r.state.profile.streakDays).toBe(2);
    expect(r.state.lastDailyCycle).toBe("2026-12-18");
    expect(r.state.tasks.find((t) => t.id === "q-1")).toMatchObject({ title: "Buy milk", date: "2026-12-18", repeat: null });
    expect(r.state.profile.totalDone).toBe(2);
  });
  it("ignores a done for a task already done that day", () => {
    const s = completeTask(makeState(NOW, [makeTask({ id: "a" })]), NOW, "a").state;
    const r = applyQueue(s, NOW, [{ type: "done", taskId: "a", day: "2026-12-18", title: "", atMillis: NOW.getTime() }]);
    expect(r.state.profile.totalDone).toBe(1);
  });
});

describe("addShared", () => {
  const reply = '```json\n{"tasks": [{"title": "Gym", "date": "2026-12-19", "time": "07:00"}, {"title": "Pay rent", "subtasks": ["Transfer"]}]}\n```';
  it("adds every task from an AI reply", () => {
    const r = addShared(makeState(NOW, []), NOW, reply);
    expect(r.added).toBe(2);
    expect(r.state.tasks.map((t) => [t.title, t.date, t.time])).toEqual([["Gym", "2026-12-19", "07:00"], ["Pay rent", null, null]]);
    expect(r.state.tasks[1].subtasks.map((c) => c.title)).toEqual(["Transfer"]);
  });
  it("turns plain text into one task for today, links into notes", () => {
    const r = addShared(makeState(NOW, []), NOW, "Read this https://example.com");
    expect(r.added).toBe(1);
    expect(r.state.tasks[0]).toMatchObject({ title: "Read this https://example.com", date: "2026-12-18", notes: "Read this https://example.com" });
  });
  it("uses fixed ids when given a seed, so a replay adds nothing", () => {
    const once = addShared(makeState(NOW, []), NOW, reply, undefined, "q1");
    expect(once.state.tasks.map((t) => t.id)).toEqual(["q1-0", "q1-1"]);
    const twice = applyQueue(once.state, NOW, [{ type: "share", taskId: "q1", day: "2026-12-18", title: reply, atMillis: NOW.getTime() }]);
    expect(twice.state.tasks).toHaveLength(2);
  });
  it("applies queued shares from when the island couldn't run", () => {
    const r = applyQueue(makeState(NOW, []), NOW, [{ type: "share", taskId: "q2", day: "2026-12-18", title: reply, atMillis: NOW.getTime() }]);
    expect(r.state.tasks.map((t) => t.title)).toEqual(["Gym", "Pay rent"]);
  });
});

describe("disrupt today", () => {
  const today = "2026-12-18";
  it("slept in clears earlier times and undo restores them", () => {
    const s = makeState(NOW, [oneOff({ id: "a", date: today, time: "09:00" }), oneOff({ id: "b", date: today, time: "15:00" })]);
    const r = disrupt(s, NOW, { kind: "slept-in", at: "10:00" });
    expect(r.state.tasks.find((t) => t.id === "a")!.time).toBeNull();
    expect(r.state.tasks.find((t) => t.id === "b")!.time).toBe("15:00");
    expect(r.state.disruptions[0]).toMatchObject({ day: today, kind: "slept-in", at: "10:00", untimed: [{ id: "a", time: "09:00" }] });
    const u = undoDisruption(r.state, NOW);
    expect(u.state.tasks.find((t) => t.id === "a")!.time).toBe("09:00");
    expect(u.state.disruptions).toEqual([]);
  });
  it("slept in defaults to now", () => {
    expect(disrupt(makeState(NOW), NOW, { kind: "slept-in" }).state.disruptions[0].at).toBe("12:00");
  });
  it("out all day pauses repeats", () => {
    const s = makeState(NOW, [makeTask({ id: "r" }), oneOff({ id: "o", date: today })]);
    expect(progressFor(s, today).total).toBe(2);
    const r = disrupt(s, NOW, { kind: "out", at: "18:00" });
    expect(progressFor(r.state, today).total).toBe(1);
  });
  it("one disruption per day", () => {
    const a = disrupt(makeState(NOW), NOW, { kind: "out" }).state;
    const b = disrupt(a, NOW, { kind: "late-night", lateBy: 2, moveAlarm: true }).state;
    expect(b.disruptions).toHaveLength(1);
    expect(b.disruptions[0]).toMatchObject({ kind: "late-night", lateBy: 2, moveAlarm: true });
  });
});

describe("routines", () => {
  const on = (s: ReturnType<typeof makeState>, enabled = true) =>
    updateSettings(s, NOW, { ...s.settings, planner: { ...s.settings.planner, enabled } }, null).state;
  const routines = (s: ReturnType<typeof makeState>) => s.tasks.filter((t) => t.routine);

  it("enabling the planner adds routines", () => {
    const r = routines(on(makeState(NOW)));
    expect(r.map((t) => t.routine).sort()).toEqual(["evening", "morning"]);
    for (const t of r) {
      expect(t.subtasks).toHaveLength(4);
      expect(t.repeat?.unit).toBe("day");
      expect(t.time).toBeNull();
      expect(t.date).toBe("2026-12-18");
    }
    expect(r.find((t) => t.routine === "morning")!.title).toBe("Morning routine");
  });
  it("edited steps survive a settings save", () => {
    const s = on(makeState(NOW));
    s.tasks.find((t) => t.routine === "morning")!.subtasks = [{ id: "x", title: "Coffee", done: false }];
    const again = on(s);
    expect(routines(again)).toHaveLength(2);
    expect(again.tasks.find((t) => t.routine === "morning")!.subtasks.map((c) => c.title)).toEqual(["Coffee"]);
  });
  it("turning a routine or the planner off removes it", () => {
    const s = on(makeState(NOW));
    const noEvening = updateSettings(s, NOW, { ...s.settings, planner: { ...s.settings.planner, eveningRoutine: false } }, null).state;
    expect(routines(noEvening).map((t) => t.routine)).toEqual(["morning"]);
    expect(routines(on(s, false))).toEqual([]);
  });
  it("ticking the last step completes the routine", () => {
    let s = on(makeState(NOW));
    const m = s.tasks.find((t) => t.routine === "morning")!;
    for (const c of m.subtasks) s = toggleSubtask(s, NOW, m.id, c.id).state;
    expect(s.tasks.find((t) => t.id === m.id)!.completedDay).toBe("2026-12-18");
  });
  it("routines sort first and last", () => {
    const s = on(makeState(NOW, [oneOff({ id: "a", date: "2026-12-18", time: "09:00" }), oneOff({ id: "b", date: "2026-12-18" })]));
    const order = poolFor(s, "2026-12-18").sort(byTime).map((t) => t.routine ?? t.id);
    expect(order).toEqual(["morning", "a", "b", "evening"]);
  });
});
