import { describe, expect, it } from "vitest";
import { moveTask, planTomorrow, setTaskTime } from "./plan";
import { makeState, makeTask, oneOff } from "./testUtils";

const NOON = new Date(2026, 11, 16, 12, 0);

describe("plan tomorrow", () => {
  const state = () =>
    makeState(NOON, [
      oneOff({ id: "left", title: "Left", date: "2026-12-16" }),
      oneOff({ id: "late", title: "Late", date: "2026-12-14" }),
      oneOff({ id: "tmr", title: "Tomorrow", date: "2026-12-17", time: "10:00" }),
      oneOff({ id: "ghost", title: "Ghost", haunt: { since: "2026-12-01", nudge: null } }),
      makeTask({ id: "rep", title: "Daily" }),
      oneOff({ id: "fin", title: "Finished", date: "2026-12-16", completedAt: "x", completedDay: "2026-12-16" }),
    ]);
  it("gathers leftovers, tomorrow and haunting tasks", () => {
    const p = planTomorrow(state(), NOON);
    expect(p.tomorrow).toBe("2026-12-17");
    expect(p.leftover.map((t) => t.id)).toEqual(["late", "left"]);
    expect(p.planned.map((t) => t.id)).toEqual(["tmr", "rep"]);
    expect(p.haunting.map((t) => t.id)).toEqual(["ghost"]);
  });
  it("moving a haunting task to tomorrow ends the haunt", () => {
    const s = moveTask(state(), NOON, "ghost", "2026-12-17").state;
    expect(s.tasks.find((t) => t.id === "ghost")).toMatchObject({ date: "2026-12-17", haunt: null });
  });
  it("clearing a date keeps the time off", () => {
    const s = moveTask(state(), NOON, "tmr", null).state;
    expect(s.tasks.find((t) => t.id === "tmr")).toMatchObject({ date: null, time: null });
  });
  it("repeating tasks don't move", () => {
    expect(() => moveTask(state(), NOON, "rep", "2026-12-18")).toThrow();
  });
  it("sets and clears a time", () => {
    let s = setTaskTime(state(), NOON, "left", "18:30").state;
    expect(s.tasks.find((t) => t.id === "left")!.time).toBe("18:30");
    s = setTaskTime(s, NOON, "left", null).state;
    expect(s.tasks.find((t) => t.id === "left")!.time).toBeNull();
  });
});
