import { describe, expect, it } from "vitest";
import { applyQueue, completeTask, deleteList, toggleSubtask, uncompleteTask, upsertList, upsertTask } from "./actions";
import { makeState, makeTask, oneOff } from "./testUtils";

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
