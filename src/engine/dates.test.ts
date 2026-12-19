import { describe, expect, it } from "vitest";
import { addDays, cycleDay, dayOfWeekMon0 } from "./dates";

describe("cycleDay", () => {
  it("counts time before the reset hour toward the previous day", () => {
    expect(cycleDay(new Date(2026, 11, 16, 1, 0), 4)).toBe("2026-12-15");
  });
  it("starts the new day exactly at the reset hour", () => {
    expect(cycleDay(new Date(2026, 11, 16, 4, 0), 4)).toBe("2026-12-16");
  });
  it("uses local dates, not UTC", () => {
    expect(cycleDay(new Date(2026, 0, 1, 23, 30), 0)).toBe("2026-01-01");
  });
});

describe("day helpers", () => {
  it("adds days across month ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("gives Monday = 0", () => {
    expect(dayOfWeekMon0("2026-12-14")).toBe(0);
    expect(dayOfWeekMon0("2026-12-20")).toBe(6);
  });
});
