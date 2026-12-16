import { describe, expect, it } from "vitest";
import { migrate } from "./migrate";

const NOW = new Date(2026, 11, 16, 12, 0);

function v1Fixture(theme = "clean-light") {
  return {
    schemaVersion: 1,
    profile: {
      commanderName: "Omar", level: 4, xp: 10, xpToNext: 220, shards: 333, warpTickets: 2,
      starlightDust: 20, streakDays: 6, bestStreak: 9, streakShields: 1, encounterPoints: 1,
      maxEncounterPoints: 4, seasonLevel: 2, seasonXp: 0, claimedSeasonLevels: [], pity4: 0, pity5: 0,
      equippedTheme: theme, equippedTitle: "Daily Planner", equippedFrame: "frame-standard",
      unlockedCosmetics: ["theme-clean-light"], checkInDay: 0, lastCheckInCycle: null,
      totalQuestsCompleted: 12, totalFocusMinutes: 0, totalWarps: 0,
    },
    settings: { dailyResetHour: 4, weeklyResetWeekday: 0, dailyCapsuleEnabled: true, focusCapsuleEnabled: true },
    dailyActivityPoints: 60,
    weeklyActivityPoints: 0,
    lastDailyCycle: "2026-12-16",
    lastWeeklyCycle: "2026-12-14",
    dailyChests: [],
    weeklyChests: [],
    campaigns: [{ id: "c1", title: "Camp" }],
    quests: [
      { id: "d1", title: "Daily", kind: "daily", completedAt: new Date(2026, 11, 16, 9).toISOString(), claimedAt: null,
        subObjectives: [], targetCount: 1, currentCount: 1 },
      { id: "w1", title: "Weekly", kind: "weekly", completedAt: null, claimedAt: null, subObjectives: [] },
    ],
    irlRewards: [],
    history: [],
  };
}

describe("migrate", () => {
  it("fills new mission fields for old dailies", () => {
    const s = migrate(v1Fixture(), NOW);
    const d = s.quests.find((q) => q.id === "d1")!;
    expect(d.repeat).toEqual({ type: "daily" });
    expect(d.slot).toBe("anytime");
    expect(d.reminderTime).toBeNull();
    expect(d.completedDay).toBe("2026-12-16");
    expect(s.quests.find((q) => q.id === "w1")!.repeat).toBeNull();
  });
  it("fills new settings with defaults and bumps the schema", () => {
    const s = migrate(v1Fixture(), NOW);
    expect(s.schemaVersion).toBe(3);
    expect(s.settings.remindersEnabled).toBe(true);
    expect(s.settings.eodWarningEnabled).toBe(true);
    expect(s.settings.eodWarningHours).toBe(3);
    expect(s.settings.soundsEnabled).toBe(false);
    expect(s.settings.hapticsEnabled).toBe(true);
    expect(s.settings.onboarded).toBe(true);
    expect(s.dailyReservePercent).toBe(0);
    expect("dailyActivityPoints" in s).toBe(false);
  });
  it("keeps player progress", () => {
    const s = migrate(v1Fixture(), NOW);
    expect(s.profile.shards).toBe(333);
    expect(s.profile.level).toBe(4);
    expect(s.profile.streakDays).toBe(6);
    expect(s.campaigns).toHaveLength(1);
    expect(s.dailyChests).toHaveLength(5);
  });
  it("moves the old default theme to Night Ops but keeps other choices", () => {
    expect(migrate(v1Fixture(), NOW).profile.equippedTheme).toBe("night-ops");
    expect(migrate(v1Fixture("sage-forest"), NOW).profile.equippedTheme).toBe("sage-forest");
    expect(migrate(v1Fixture(), NOW).profile.unlockedCosmetics).toContain("theme-night-ops");
  });
  it("rejects non-objects", () => {
    expect(() => migrate("nope", NOW)).toThrow();
  });
  it("leaves a current-version state unchanged in shape", () => {
    const once = migrate(v1Fixture(), NOW);
    expect(migrate(JSON.parse(JSON.stringify(once)), NOW)).toEqual(once);
  });
});
