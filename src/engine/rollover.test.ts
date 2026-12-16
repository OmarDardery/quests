import { describe, expect, it } from "vitest";
import { applyRollover } from "./rollover";
import { completeMission } from "./actions";
import { makeQuest, makeState } from "./testUtils";

const DAY1 = new Date(2026, 11, 14, 12, 0); // Mon

function at(day: number, hour = 12) {
  return new Date(2026, 11, day, hour, 0);
}

describe("applyRollover", () => {
  it("does nothing within the same cycle day", () => {
    const s = makeState(DAY1, [makeQuest()]);
    expect(applyRollover(s, at(14, 23))).toBe(false);
  });

  it("extends the streak after a cleared day and resets dailies", () => {
    const s = completeMission(makeState(DAY1, [makeQuest({ id: "a" })]), DAY1, "a").state;
    s.profile.streakDays = 4;
    expect(applyRollover(s, at(15))).toBe(true);
    expect(s.profile.streakDays).toBe(5);
    expect(s.quests[0].completedAt).toBeNull();
    expect(s.quests[0].claimedAt).toBeNull();
    expect(s.dailyChests.every((c) => !c.claimed)).toBe(true);
    expect(s.lastDailyCycle).toBe("2026-12-15");
    expect(s.history.find((h) => h.cycleDate === "2026-12-14")?.activityPoints).toBe(100);
  });

  it("spends a shield on a missed day and keeps the streak", () => {
    const s = makeState(DAY1, [makeQuest()]);
    s.profile.streakDays = 4;
    s.profile.streakShields = 2;
    applyRollover(s, at(15));
    expect(s.profile.streakDays).toBe(4);
    expect(s.profile.streakShields).toBe(1);
  });

  it("burns shields across several missed days, then resets the streak", () => {
    const s = makeState(DAY1, [makeQuest()]);
    s.profile.streakDays = 7;
    s.profile.streakShields = 2;
    applyRollover(s, at(17)); // 14, 15, 16 missed
    expect(s.profile.streakShields).toBe(0);
    expect(s.profile.streakDays).toBe(0);
  });

  it("does not break the streak on rest days", () => {
    const s = makeState(DAY1, [makeQuest({ repeat: { type: "weekdays", days: [3] } })]); // Thursdays only
    s.profile.streakDays = 3;
    s.profile.streakShields = 0;
    applyRollover(s, at(17)); // Mon, Tue, Wed are rest days
    expect(s.profile.streakDays).toBe(3);
  });

  it("clears the Reserve bonus at reset", () => {
    const s = makeState(DAY1, [makeQuest()]);
    s.dailyReservePercent = 25;
    applyRollover(s, at(15));
    expect(s.dailyReservePercent).toBe(0);
  });

  it("resets weekly missions when a new week starts", () => {
    const s = completeMission(makeState(DAY1, [makeQuest({ id: "w", kind: "weekly", repeat: null })]), DAY1, "w").state;
    applyRollover(s, at(21));
    expect(s.weeklyActivityPoints).toBe(0);
    expect(s.quests[0].completedAt).toBeNull();
  });

  it("keeps completed side missions done across days", () => {
    const s = completeMission(makeState(DAY1, [makeQuest({ id: "t", kind: "side", repeat: null, dueDate: "2026-12-14" })]), DAY1, "t").state;
    applyRollover(s, at(15));
    expect(s.quests[0].claimedAt).not.toBeNull();
  });
});
