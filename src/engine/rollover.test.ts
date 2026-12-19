import { describe, expect, it } from "vitest";
import { applyRollover } from "./rollover";
import { makeState, makeTask, oneOff } from "./testUtils";

const day = (d: number, h = 12) => new Date(2026, 11, d, h, 0);

describe("applyRollover", () => {
  it("drops disruptions older than yesterday", () => {
    const s = makeState(day(17));
    const d = (dd: string) => ({ day: dd, kind: "out" as const, at: null, lateBy: 0, moveAlarm: false, untimed: [] });
    s.disruptions = [d("2026-12-15"), d("2026-12-17")];
    applyRollover(s, day(18));
    expect(s.disruptions.map((x) => x.day)).toEqual(["2026-12-17"]);
  });
  it("reopens repeating tasks at a new day", () => {
    const s = makeState(day(17), [makeTask({ completedDay: "2026-12-17", completedAt: day(17).toISOString() })]);
    applyRollover(s, day(18));
    expect(s.tasks[0].completedAt).toBeNull();
    expect(s.lastDailyCycle).toBe("2026-12-18");
  });
  it("rollover changes no profile fields", () => {
    const s = makeState(day(15), [makeTask(), oneOff({ date: "2026-12-15" })]);
    const before = structuredClone(s.profile);
    applyRollover(s, day(18));
    expect(s.profile).toEqual(before);
    expect(Object.keys(s.profile)).toEqual(["name"]);
  });
  it("treats hours before the reset hour as the previous day", () => {
    const s = makeState(day(17), []);
    expect(applyRollover(s, day(18, 3))).toBe(false);
  });
});
