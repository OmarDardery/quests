import { describe, expect, it } from "vitest";
import {
  completeTask, completeFocusSession, deleteProject, deleteTask, quickAdd, stepTask, toggleChecklist,
  uncompleteTask, upsertProject, upsertTask,
} from "./actions";
import { makeState, makeTask } from "./testUtils";

const NOW = new Date(2026, 11, 16, 12, 0);
const TODAY = "2026-12-16";

describe("completing tasks", () => {
  it("marks a task done for today and counts it", () => {
    const r = completeTask(makeState(NOW, [makeTask({ id: "a" })]), NOW, "a");
    const t = r.state.tasks[0];
    expect(t.completedDay).toBe(TODAY);
    expect(t.completedAt).not.toBeNull();
    expect(r.state.profile.totalDone).toBe(1);
    expect(r.events).toEqual(["done", "day-cleared"]);
  });
  it("has no reward fields on the result or the state", () => {
    const r = completeTask(makeState(NOW, [makeTask({ id: "a" })]), NOW, "a");
    expect(Object.keys(r).sort()).toEqual(["events", "state"]);
    expect(Object.keys(r.state.profile).sort()).toEqual(
      ["bestStreak", "name", "streakDays", "streakShields", "totalDone", "totalFocusMinutes"]
    );
  });
  it("does not report day-cleared while tasks remain", () => {
    const r = completeTask(makeState(NOW, [makeTask({ id: "a" }), makeTask({ id: "b" })]), NOW, "a");
    expect(r.events).toEqual(["done"]);
  });
  it("refuses to complete a task twice", () => {
    const s = completeTask(makeState(NOW, [makeTask({ id: "a" })]), NOW, "a").state;
    expect(() => completeTask(s, NOW, "a")).toThrow();
  });
  it("can be undone with uncompleteTask", () => {
    const s = completeTask(makeState(NOW, [makeTask({ id: "a", checklist: [{ id: "c", title: "x", done: false }] })]), NOW, "a").state;
    const u = uncompleteTask(s, NOW, "a").state;
    expect(u.tasks[0].completedAt).toBeNull();
    expect(u.tasks[0].completedDay).toBeNull();
    expect(u.profile.totalDone).toBe(0);
  });
  it("completes after the last repetition", () => {
    let s = makeState(NOW, [makeTask({ id: "a", targetCount: 2 })]);
    s = stepTask(s, NOW, "a", 1).state;
    expect(s.tasks[0].completedAt).toBeNull();
    const r = stepTask(s, NOW, "a", 1);
    expect(r.state.tasks[0].completedAt).not.toBeNull();
    expect(r.events).toContain("done");
  });
  it("completes when the last checklist item is ticked", () => {
    const s = makeState(NOW, [makeTask({ id: "a", checklist: [{ id: "c1", title: "x", done: true }, { id: "c2", title: "y", done: false }] })]);
    expect(toggleChecklist(s, NOW, "a", "c2").state.tasks[0].completedAt).not.toBeNull();
  });
});

describe("editing", () => {
  it("quick-adds a to-do due today or a daily routine", () => {
    let s = quickAdd(makeState(NOW), NOW, "Buy milk", "today").state;
    expect(s.tasks[0]).toMatchObject({ kind: "todo", dueDate: TODAY, repeat: null, weight: 2 });
    s = quickAdd(s, NOW, "Stretch", "routine").state;
    expect(s.tasks[1]).toMatchObject({ kind: "routine", repeat: { type: "daily" } });
  });
  it("rejects a blank title", () => {
    expect(() => quickAdd(makeState(NOW), NOW, "  ", "today")).toThrow();
  });
  it("upserts a task and keeps checklist state for unchanged items", () => {
    const s = makeState(NOW, [makeTask({ id: "a", checklist: [{ id: "c1", title: "x", done: true }] })]);
    const r = upsertTask(s, NOW, {
      id: "a", title: "Renamed", notes: "", kind: "routine", projectId: null, weight: 3, targetCount: 1,
      checklist: ["x", "y"], focusMinutes: 25, dueDate: null, repeat: { type: "daily" }, slot: "morning", reminderTime: "08:00",
    });
    const t = r.state.tasks[0];
    expect(t.title).toBe("Renamed");
    expect(t.checklist[0]).toMatchObject({ id: "c1", done: true });
    expect(t.checklist[1]).toMatchObject({ title: "y", done: false });
  });
  it("deletes a task", () => {
    expect(deleteTask(makeState(NOW, [makeTask({ id: "a" })]), NOW, "a").state.tasks).toHaveLength(0);
  });
  it("deleting a project keeps its tasks, unassigned", () => {
    let s = upsertProject(makeState(NOW), NOW, { id: null, title: "Move house", notes: "" }).state;
    const pid = s.projects[0].id;
    s.tasks.push(makeTask({ id: "a", kind: "todo", repeat: null, projectId: pid }));
    s = deleteProject(s, NOW, pid).state;
    expect(s.projects).toHaveLength(0);
    expect(s.tasks[0].projectId).toBeNull();
  });
});

describe("focus", () => {
  it("logs minutes and steps the linked task", () => {
    const r = completeFocusSession(makeState(NOW, [makeTask({ id: "a" })]), NOW, "a", 25);
    expect(r.state.profile.totalFocusMinutes).toBe(25);
    expect(r.state.tasks[0].completedAt).not.toBeNull();
  });
});
