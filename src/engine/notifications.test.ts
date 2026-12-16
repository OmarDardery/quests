import { describe, expect, it } from "vitest";
import { buildSchedule } from "./notifications";
import { completeMission } from "./actions";
import { makeQuest, makeState } from "./testUtils";

const NOON = new Date(2026, 11, 16, 12, 0);

describe("buildSchedule reminders", () => {
  it("reminds about an undone mission at its reminder time", () => {
    const s = makeState(NOON, [makeQuest({ id: "a", title: "Dishes", reminderTime: "18:00" })]);
    const r = buildSchedule(s, NOON).reminders.find((x) => x.id === "a@2026-12-16");
    expect(r?.atMillis).toBe(new Date(2026, 11, 16, 18, 0).getTime());
    expect(r?.title).toBe("Dishes");
  });
  it("skips missions already passed", () => {
    const s = completeMission(makeState(NOON, [makeQuest({ id: "a", reminderTime: "18:00" })]), NOON, "a").state;
    expect(buildSchedule(s, NOON).reminders.some((x) => x.id === "a@2026-12-16")).toBe(false);
  });
  it("skips everything when reminders are off", () => {
    const s = makeState(NOON, [makeQuest({ id: "a", reminderTime: "18:00" })]);
    s.settings.remindersEnabled = false;
    expect(buildSchedule(s, NOON).reminders.filter((x) => x.id.startsWith("a@"))).toHaveLength(0);
  });
  it("schedules tomorrow's reminder too", () => {
    const s = makeState(NOON, [makeQuest({ id: "a", reminderTime: "08:00" })]);
    const ids = buildSchedule(s, NOON).reminders.map((x) => x.id);
    expect(ids).toContain("a@2026-12-17");
    expect(ids).not.toContain("a@2026-12-16"); // 08:00 today already passed
  });
  it("puts a reminder before the reset hour on the next calendar day", () => {
    const s = makeState(NOON, [makeQuest({ id: "a", reminderTime: "01:00" })]);
    const r = buildSchedule(s, NOON).reminders.find((x) => x.id === "a@2026-12-16");
    expect(r?.atMillis).toBe(new Date(2026, 11, 17, 1, 0).getTime());
  });
});

describe("buildSchedule end-of-day warning", () => {
  it("warns 3 hours before reset when the day isn't cleared", () => {
    const s = makeState(NOON, [makeQuest()]);
    expect(buildSchedule(s, NOON).eodWarning?.atMillis).toBe(new Date(2026, 11, 17, 1, 0).getTime());
  });
  it("stays quiet once the day is cleared", () => {
    const s = completeMission(makeState(NOON, [makeQuest({ id: "a" })]), NOON, "a").state;
    expect(buildSchedule(s, NOON).eodWarning).toBeNull();
  });
});

describe("buildSchedule capsule", () => {
  it("shows missions left and hours to reset", () => {
    const midnight = new Date(2026, 11, 17, 0, 0);
    const s = makeState(midnight, [makeQuest({ id: "a" }), makeQuest({ id: "b" })]);
    expect(buildSchedule(s, midnight).capsule?.chipText).toBe("2 left · 4h");
  });
  it("shows minutes in the last hour", () => {
    const t = new Date(2026, 11, 17, 3, 25);
    const s = makeState(t, [makeQuest()]);
    expect(buildSchedule(s, t).capsule?.chipText).toBe("1 left · 35m");
  });
  it("says CLEARED at 100%", () => {
    const s = completeMission(makeState(NOON, [makeQuest({ id: "a" })]), NOON, "a").state;
    expect(buildSchedule(s, NOON).capsule?.chipText).toBe("CLEARED");
  });
  it("says DAY OFF on rest days", () => {
    const s = makeState(NOON, [makeQuest({ repeat: { type: "weekdays", days: [0] } })]);
    expect(buildSchedule(s, NOON).capsule?.chipText).toBe("DAY OFF");
  });
  it("is null when the capsule is disabled", () => {
    const s = makeState(NOON, [makeQuest()]);
    s.settings.dailyCapsuleEnabled = false;
    expect(buildSchedule(s, NOON).capsule).toBeNull();
    expect(buildSchedule(s, NOON).nextDayCapsule).toBeNull();
  });
  it("prepares the next day's capsule for the reset alarm", () => {
    const s = completeMission(makeState(NOON, [makeQuest({ id: "a" }), makeQuest({ id: "b", repeat: { type: "weekdays", days: [3] } })]), NOON, "a").state;
    const sch = buildSchedule(s, NOON);
    expect(sch.resetAtMillis).toBe(new Date(2026, 11, 17, 4, 0).getTime());
    expect(sch.nextDayCapsule).toMatchObject({ percent: 0, remaining: 2, chipText: "2 left" });
  });
});
