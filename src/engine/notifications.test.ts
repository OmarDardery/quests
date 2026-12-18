import { describe, expect, it } from "vitest";
import { buildSchedule } from "./notifications";
import { completeTask } from "./actions";
import { makeState, makeTask } from "./testUtils";

const NOON = new Date(2026, 11, 16, 12, 0);

describe("buildSchedule reminders", () => {
  it("reminds about an undone task at its reminder time", () => {
    const s = makeState(NOON, [makeTask({ id: "a", title: "Dishes", reminderTime: "18:00" })]);
    const r = buildSchedule(s, NOON).reminders.find((x) => x.id === "a@2026-12-16");
    expect(r?.atMillis).toBe(new Date(2026, 11, 16, 18, 0).getTime());
    expect(r?.title).toBe("Dishes");
  });
  it("skips tasks already done", () => {
    const s = completeTask(makeState(NOON, [makeTask({ id: "a", reminderTime: "18:00" })]), NOON, "a").state;
    expect(buildSchedule(s, NOON).reminders.some((x) => x.id === "a@2026-12-16")).toBe(false);
  });
  it("skips everything when reminders are off", () => {
    const s = makeState(NOON, [makeTask({ id: "a", reminderTime: "18:00" })]);
    s.settings.remindersEnabled = false;
    expect(buildSchedule(s, NOON).reminders.filter((x) => x.id.startsWith("a@"))).toHaveLength(0);
  });
  it("schedules tomorrow's reminder too", () => {
    const s = makeState(NOON, [makeTask({ id: "a", reminderTime: "08:00" })]);
    const ids = buildSchedule(s, NOON).reminders.map((x) => x.id);
    expect(ids).toContain("a@2026-12-17");
    expect(ids).not.toContain("a@2026-12-16"); // 08:00 today already passed
  });
  it("puts a reminder before the reset hour on the next calendar day", () => {
    const s = makeState(NOON, [makeTask({ id: "a", reminderTime: "01:00" })]);
    const r = buildSchedule(s, NOON).reminders.find((x) => x.id === "a@2026-12-16");
    expect(r?.atMillis).toBe(new Date(2026, 11, 17, 1, 0).getTime());
  });
});

describe("buildSchedule copy", () => {
  it("uses plain task wording with no rewards", () => {
    const s = makeState(NOON, [makeTask({ id: "a", title: "Dishes", reminderTime: "18:00" })]);
    const sch = buildSchedule(s, NOON);
    const all = JSON.stringify(sch);
    expect(all).not.toMatch(/mission|gem|crate|contract/i);
    expect(sch.reminders.find((x) => x.id === "a@2026-12-16")?.body).toBe("Scheduled for today");
    expect(sch.capsule).not.toHaveProperty("nextChestPercent");
  });
});

describe("buildSchedule end-of-day warning", () => {
  it("warns 3 hours before reset when the day isn't cleared", () => {
    const s = makeState(NOON, [makeTask()]);
    expect(buildSchedule(s, NOON).eodWarning?.atMillis).toBe(new Date(2026, 11, 17, 1, 0).getTime());
  });
  it("stays quiet once the day is cleared", () => {
    const s = completeTask(makeState(NOON, [makeTask({ id: "a" })]), NOON, "a").state;
    expect(buildSchedule(s, NOON).eodWarning).toBeNull();
  });
});

describe("buildSchedule capsule", () => {
  it("shows tasks left and hours to reset", () => {
    const midnight = new Date(2026, 11, 17, 0, 0);
    const s = makeState(midnight, [makeTask({ id: "a" }), makeTask({ id: "b" })]);
    expect(buildSchedule(s, midnight).capsule?.chipText).toBe("2 left · 4h");
  });
  it("shows minutes in the last hour", () => {
    const t = new Date(2026, 11, 17, 3, 25);
    const s = makeState(t, [makeTask()]);
    expect(buildSchedule(s, t).capsule?.chipText).toBe("1 left · 35m");
  });
  it("says ALL DONE at 100%", () => {
    const s = completeTask(makeState(NOON, [makeTask({ id: "a" })]), NOON, "a").state;
    expect(buildSchedule(s, NOON).capsule?.chipText).toBe("ALL DONE");
  });
  it("says DAY OFF on rest days", () => {
    const s = makeState(NOON, [makeTask({ repeat: { type: "weekdays", days: [0] } })]);
    expect(buildSchedule(s, NOON).capsule?.chipText).toBe("DAY OFF");
  });
  it("is null when the capsule is disabled", () => {
    const s = makeState(NOON, [makeTask()]);
    s.settings.dailyCapsuleEnabled = false;
    expect(buildSchedule(s, NOON).capsule).toBeNull();
    expect(buildSchedule(s, NOON).nextDayCapsule).toBeNull();
  });
  it("prepares the next day's capsule for the reset alarm", () => {
    const s = completeTask(makeState(NOON, [makeTask({ id: "a" }), makeTask({ id: "b", repeat: { type: "weekdays", days: [3] } })]), NOON, "a").state;
    const sch = buildSchedule(s, NOON);
    expect(sch.resetAtMillis).toBe(new Date(2026, 11, 17, 4, 0).getTime());
    expect(sch.nextDayCapsule).toMatchObject({ percent: 0, remaining: 2, chipText: "2 left" });
  });
});
