import { describe, expect, it } from "vitest";
import { describeRepeat, nextOccurrence, occursOn } from "./schedule";
import { Repeat } from "../types/quests";

const r = (unit: Repeat["unit"], every = 1, weekdays: number[] = []): Repeat => ({ unit, every, weekdays });
const t = (repeat: Repeat, date = "2026-12-18") => ({ repeat, date }); // Friday

describe("occursOn", () => {
  it("never before the start date", () => {
    expect(occursOn(t(r("day")), "2026-12-17")).toBe(false);
    expect(occursOn(t(r("day")), "2026-12-18")).toBe(true);
  });
  it("every N days", () => {
    expect([18, 19, 20, 21].map((d) => occursOn(t(r("day", 3)), `2026-12-${d}`))).toEqual([true, false, false, true]);
  });
  it("weekly defaults to the start weekday", () => {
    expect(occursOn(t(r("week")), "2026-12-25")).toBe(true);
    expect(occursOn(t(r("week")), "2026-12-24")).toBe(false);
  });
  it("every 2 weeks on chosen weekdays", () => {
    const x = t(r("week", 2, [0, 3])); // Mon, Thu; week of Dec 14 is week 0
    expect(occursOn(x, "2026-12-21")).toBe(false); // week 1
    expect(occursOn(x, "2026-12-28")).toBe(true); // week 2, Monday
    expect(occursOn(x, "2026-12-31")).toBe(true); // week 2, Thursday
  });
  it("monthly clamps to the end of short months", () => {
    const x = t(r("month"), "2026-01-31");
    expect(occursOn(x, "2026-02-28")).toBe(true);
    expect(occursOn(x, "2026-03-31")).toBe(true);
    expect(occursOn(x, "2026-03-30")).toBe(false);
  });
  it("every 3 months and yearly", () => {
    expect(occursOn(t(r("month", 3)), "2027-03-18")).toBe(true);
    expect(occursOn(t(r("month", 3)), "2027-01-18")).toBe(false);
    expect(occursOn(t(r("year")), "2027-12-18")).toBe(true);
    expect(occursOn(t(r("year")), "2027-06-18")).toBe(false);
  });
  it("finds the next occurrence", () => {
    expect(nextOccurrence(t(r("week", 1, [0])), "2026-12-18")).toBe("2026-12-21");
  });
});

describe("describeRepeat", () => {
  it.each([
    [r("day"), "Daily"],
    [r("day", 2), "Every 2 days"],
    [r("week"), "Weekly"],
    [r("week", 1, [0, 1, 2, 3, 4]), "Weekdays"],
    [r("week", 1, [5, 6]), "Weekends"],
    [r("week", 2, [0, 3]), "Every 2 weeks on Mon, Thu"],
    [r("month"), "Monthly"],
    [r("year", 2), "Every 2 years"],
  ])("%j → %s", (rule, text) => {
    expect(describeRepeat(rule, "2026-12-18")).toBe(text);
  });
  it("says Never for no repeat", () => expect(describeRepeat(null, null)).toBe("Never"));
});
