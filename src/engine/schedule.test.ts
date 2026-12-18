import { describe, expect, it } from "vitest";
import { isScheduledOn } from "./schedule";
import { makeTask } from "./testUtils";

describe("isScheduledOn", () => {
  it("schedules every-day dailies on any day", () => {
    expect(isScheduledOn(makeTask({ repeat: { type: "daily" } }), "2026-12-15")).toBe(true);
  });
  it("respects chosen weekdays", () => {
    const q = makeTask({ repeat: { type: "weekdays", days: [0, 2, 4] } });
    expect(isScheduledOn(q, "2026-12-14")).toBe(true);
    expect(isScheduledOn(q, "2026-12-15")).toBe(false);
  });
  it("repeats every N days from the anchor", () => {
    const q = makeTask({ repeat: { type: "interval", every: 3, anchor: "2026-12-01" } });
    expect(isScheduledOn(q, "2026-12-01")).toBe(true);
    expect(isScheduledOn(q, "2026-12-04")).toBe(true);
    expect(isScheduledOn(q, "2026-12-05")).toBe(false);
    expect(isScheduledOn(q, "2026-11-28")).toBe(false);
  });
  it("falls back to the last day of short months for monthly repeats", () => {
    const q = makeTask({ repeat: { type: "monthly", day: 31 } });
    expect(isScheduledOn(q, "2026-11-30")).toBe(true);
    expect(isScheduledOn(q, "2026-11-29")).toBe(false);
    expect(isScheduledOn(q, "2027-02-28")).toBe(true);
    expect(isScheduledOn(q, "2026-12-31")).toBe(true);
  });
  it("never schedules non-daily kinds", () => {
    expect(isScheduledOn(makeTask({ kind: "weekly", repeat: { type: "daily" } }), "2026-12-15")).toBe(false);
  });
  it("treats a missing repeat on a daily as every day", () => {
    expect(isScheduledOn(makeTask({ repeat: null }), "2026-12-15")).toBe(true);
  });
});
