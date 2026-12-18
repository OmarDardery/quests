import { describe, expect, it } from "vitest";
import { applyRollover } from "./rollover";
import { makeState, makeTask, oneOff } from "./testUtils";

const day = (d: number, h = 12) => new Date(2026, 11, d, h, 0);

describe("applyRollover", () => {
  it("off day keeps the streak through rollover", () => {
    const s = makeState(day(17), [makeTask()]);
    s.profile.streakDays = 5;
    s.profile.streakShields = 0;
    s.disruptions = [{ day: "2026-12-17", kind: "off", at: null, lateBy: 0, moveAlarm: false, untimed: [] }];
    applyRollover(s, day(18));
    expect(s.profile.streakDays).toBe(5);
    expect(s.profile.streakShields).toBe(0);
    expect(s.history.some((h) => h.cycleDate === "2026-12-17")).toBe(false);
  });
  it("drops disruptions older than yesterday", () => {
    const s = makeState(day(17));
    const d = (dd: string) => ({ day: dd, kind: "out" as const, at: null, lateBy: 0, moveAlarm: false, untimed: [] });
    s.disruptions = [d("2026-12-15"), d("2026-12-17")];
    applyRollover(s, day(18));
    expect(s.disruptions.map((x) => x.day)).toEqual(["2026-12-17"]);
  });
  it("grows the streak after a 100% day and reopens repeating tasks", () => {
    const s = makeState(day(17), [makeTask({ completedDay: "2026-12-17", completedAt: day(17).toISOString() })]);
    applyRollover(s, day(18));
    expect(s.profile.streakDays).toBe(1);
    expect(s.tasks[0].completedAt).toBeNull();
    expect(s.lastDailyCycle).toBe("2026-12-18");
  });
  it("spends a shield on a missed day, then resets the streak", () => {
    const s = makeState(day(15), [makeTask()]);
    s.profile.streakDays = 5;
    s.profile.streakShields = 1;
    applyRollover(s, day(17));
    expect(s.profile.streakShields).toBe(0);
    expect(s.profile.streakDays).toBe(0);
  });
  it("skips rest days", () => {
    const s = makeState(day(15), [oneOff({ date: "2026-12-20" })]);
    s.profile.streakDays = 4;
    applyRollover(s, day(18));
    expect(s.profile.streakDays).toBe(4);
    expect(s.profile.streakShields).toBe(2);
  });
  it("earns a shield every 7 cleared days, capped at 3", () => {
    const s = makeState(day(17), [oneOff({ date: "2026-12-17", completedAt: day(17).toISOString(), completedDay: "2026-12-17" })]);
    s.profile.streakDays = 6;
    s.profile.streakShields = 3;
    applyRollover(s, day(18));
    expect(s.profile.streakDays).toBe(7);
    expect(s.profile.streakShields).toBe(3);
  });
  it("treats hours before the reset hour as the previous day", () => {
    const s = makeState(day(17), []);
    expect(applyRollover(s, day(18, 3))).toBe(false);
  });
});
