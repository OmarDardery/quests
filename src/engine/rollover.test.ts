import { describe, expect, it } from "vitest";
import { applyRollover } from "./rollover";
import { completeTask } from "./actions";
import { makeState, makeTask } from "./testUtils";

const DAY1 = new Date(2026, 11, 14, 12, 0); // Mon
const at = (day: number, hour = 12) => new Date(2026, 11, day, hour, 0);

describe("applyRollover", () => {
  it("does nothing within the same cycle day", () => {
    expect(applyRollover(makeState(DAY1, [makeTask()]), at(14, 23))).toBe(false);
  });
  it("extends the streak after a cleared day and resets routines", () => {
    const s = completeTask(makeState(DAY1, [makeTask({ id: "a" })]), DAY1, "a").state;
    s.profile.streakDays = 4;
    expect(applyRollover(s, at(15))).toBe(true);
    expect(s.profile.streakDays).toBe(5);
    expect(s.tasks[0].completedAt).toBeNull();
    expect(s.lastDailyCycle).toBe("2026-12-15");
    expect(s.history.find((h) => h.cycleDate === "2026-12-14")?.percent).toBe(100);
  });
  it("spends a shield on a missed day and keeps the streak", () => {
    const s = makeState(DAY1, [makeTask()]);
    s.profile.streakDays = 4;
    s.profile.streakShields = 2;
    applyRollover(s, at(15));
    expect(s.profile.streakDays).toBe(4);
    expect(s.profile.streakShields).toBe(1);
  });
  it("burns shields across several missed days, then resets the streak", () => {
    const s = makeState(DAY1, [makeTask()]);
    s.profile.streakDays = 7;
    s.profile.streakShields = 2;
    applyRollover(s, at(17));
    expect(s.profile.streakShields).toBe(0);
    expect(s.profile.streakDays).toBe(0);
  });
  it("earns a shield on every 7th cleared day, up to 3", () => {
    const s = completeTask(makeState(DAY1, [makeTask({ id: "a" })]), DAY1, "a").state;
    s.profile.streakDays = 6;
    s.profile.streakShields = 1;
    applyRollover(s, at(15));
    expect(s.profile.streakDays).toBe(7);
    expect(s.profile.streakShields).toBe(2);
  });
  it("never goes above 3 shields", () => {
    const s = completeTask(makeState(DAY1, [makeTask({ id: "a" })]), DAY1, "a").state;
    s.profile.streakDays = 13;
    s.profile.streakShields = 3;
    applyRollover(s, at(15));
    expect(s.profile.streakShields).toBe(3);
  });
  it("does not break the streak on rest days", () => {
    const s = makeState(DAY1, [makeTask({ repeat: { type: "weekdays", days: [3] } })]);
    s.profile.streakDays = 3;
    s.profile.streakShields = 0;
    applyRollover(s, at(17));
    expect(s.profile.streakDays).toBe(3);
  });
  it("resets weekly tasks only when a new week starts", () => {
    const s = completeTask(makeState(DAY1, [makeTask({ id: "w", kind: "weekly", repeat: null })]), DAY1, "w").state;
    applyRollover(s, at(17));
    expect(s.tasks[0].completedAt).not.toBeNull();
    applyRollover(s, at(21));
    expect(s.tasks[0].completedAt).toBeNull();
  });
  it("keeps completed to-dos done across days", () => {
    const s = completeTask(makeState(DAY1, [makeTask({ id: "t", kind: "todo", repeat: null, dueDate: "2026-12-14" })]), DAY1, "t").state;
    applyRollover(s, at(15));
    expect(s.tasks[0].completedAt).not.toBeNull();
  });
});
