import { describe, expect, it } from "vitest";
import { act, view } from "./engine";
import { upsertTask } from "../engine/actions";
import { makeState, oneOff } from "../engine/testUtils";
import type { AppState } from "../types/quests";

const at = (h: number, mi = 0, d = 16) => new Date(2026, 11, d, h, mi).getTime();
const NOON = at(12);
const MIN = 60_000;
const live = (s: AppState, now = NOON, cursor = 0) => view(s, now, cursor).live;
const today = (id: string, title: string, time: string | null = null) => oneOff({ id, title, date: "2026-12-16", time });

describe("2.3 Live Update: a big reminder you step through", () => {
  it("prev, done, next with the position", () => {
    const s = makeState(new Date(NOON), [today("a", "Dishes"), today("b", "Laundry"), today("c", "Cook")]);
    expect(live(s)).toMatchObject({ title: "Dishes", actions: ["prev", "done", "next"] });
    expect(live(s).text).toMatch(/^1 of 3/);
    expect(live(s, NOON, 1)).toMatchObject({ title: "Laundry" });
    expect(live(s, NOON, 1).text).toMatch(/^2 of 3/);
    expect(live(s, NOON, -1).title).toBe("Cook");
  });

  it("one task: just done", () => {
    expect(live(makeState(new Date(NOON), [today("a", "Dishes")])).actions).toEqual(["done"]);
  });

  it("countdown and late keep the arrows", () => {
    const s = makeState(new Date(NOON), [today("a", "Call", "12:30"), today("b", "Dishes")]);
    expect(live(s)).toMatchObject({ kind: "soon", actions: ["prev", "done", "next"] });
  });

  it("nothing left: no buttons", () => {
    expect(live(makeState(new Date(NOON))).actions).toEqual([]);
  });

  it("running focus: pause, done, stop", () => {
    const s = act(makeState(new Date(NOON), [today("a", "Write")]), NOON, { type: "focus", id: "a" }).state;
    expect(live(s, NOON + MIN).actions).toEqual(["pause", "done", "stop"]);
    const p = act(s, NOON + MIN, { type: "focusPause" }).state;
    expect(live(p, NOON + 2 * MIN).actions).toEqual(["resume", "done", "stop"]);
  });
});

describe("2.3 focus per task", () => {
  const base = { id: "a", title: "Study", listId: null, date: "2026-12-16", time: null, repeat: null, subtasks: [] };

  it("the editor saves a focus length and mode on the task", () => {
    const s = upsertTask(makeState(new Date(NOON), [today("a", "Study")]), new Date(NOON), { ...base, focus: { minutes: 50, mode: "study" } }).state;
    expect(s.tasks[0].focus).toEqual({ minutes: 50, mode: "study" });
    expect(upsertTask(s, new Date(NOON), { ...base, focus: null }).state.tasks[0].focus).toBeNull();
    expect(upsertTask(s, new Date(NOON), base).state.tasks[0].focus).toEqual({ minutes: 50, mode: "study" });
  });

  it("starting focus uses the task's length and mode", () => {
    const t = { ...today("a", "Gym"), focus: { minutes: 60, mode: "workout" as const } };
    const f = act(makeState(new Date(NOON), [t]), NOON, { type: "focus", id: "a" }).state.focus;
    expect(f).toMatchObject({ minutes: 60, mode: "workout", endsAt: NOON + 60 * MIN });
  });

  it("a task with no focus set uses 25 min and no mode", () => {
    const f = act(makeState(new Date(NOON), [today("a", "Write")]), NOON, { type: "focus", id: "a" }).state.focus;
    expect(f).toMatchObject({ minutes: 25, mode: "none" });
  });
});

describe("2.3 panel data", () => {
  it("tasks carry their focus, and the view the running session", () => {
    let s = makeState(new Date(NOON), [today("a", "Gym"), today("b", "Dishes")]);
    s = upsertTask(s, new Date(NOON), { id: "a", title: "Gym", listId: null, date: "2026-12-16", time: null, repeat: null, subtasks: [], focus: { minutes: 60, mode: "workout" } }).state;
    const v = view(s, NOON);
    expect(v.open.find((t) => t.id === "a")?.focus).toEqual({ minutes: 60, mode: "workout" });
    expect(v.open.find((t) => t.id === "b")?.focus).toBeNull();
    expect(v.focus).toBeNull();
    const f = view(act(s, NOON, { type: "focus", id: "a" }).state, NOON + MIN).focus;
    expect(f).toMatchObject({ taskId: "a", title: "Gym", minutes: 60, mode: "workout", endsAt: NOON + 60 * MIN, pausedLeft: null });
  });

  it("'Out till' is two hours after the next full hour", () => {
    expect(view(makeState(new Date(NOON)), at(9, 41)).outUntil).toBe("12:00");
    expect(view(makeState(new Date(NOON)), at(14)).outUntil).toBe("16:00");
    expect(view(makeState(new Date(NOON)), at(22, 30)).outUntil).toBe("23:59");
  });
});
