import { describe, expect, it } from "vitest";
import { migrate } from "./migrate";

const NOW = new Date(2026, 11, 16, 12, 0);

function v1Fixture() {
  return {
    schemaVersion: 1,
    profile: {
      commanderName: "Omar", level: 4, xp: 10, shards: 333, warpTickets: 2, streakDays: 6, bestStreak: 9,
      streakShields: 5, equippedTheme: "clean-light", totalQuestsCompleted: 12, totalFocusMinutes: 40,
    },
    settings: { dailyResetHour: 5, weeklyResetWeekday: 0, dailyCapsuleEnabled: false, focusCapsuleEnabled: true },
    dailyActivityPoints: 60,
    lastDailyCycle: "2026-12-16",
    lastWeeklyCycle: "2026-12-14",
    dailyChests: [{ threshold: 20 }],
    campaigns: [{ id: "c1", title: "Camp", subtitle: "Sub" }],
    quests: [
      { id: "d1", title: "Daily", kind: "daily", activityPoints: 40, completedAt: new Date(2026, 11, 16, 9).toISOString(),
        claimedAt: new Date(2026, 11, 16, 9).toISOString(), subObjectives: [{ id: "s", title: "Step", completed: true }], targetCount: 1, currentCount: 1 },
      { id: "w1", title: "Weekly", kind: "weekly", completedAt: null, subObjectives: [] },
      { id: "st", title: "Story", kind: "story", campaignId: "c1", subObjectives: [] },
      { id: "sd", title: "Side", kind: "side", dueDate: "2026-12-20", description: "note", subObjectives: [] },
    ],
    irlRewards: [{ id: "r" }],
    history: [{ cycleDate: "2026-12-15", activityPoints: 80, questsCompleted: 3, focusMinutes: 10 }],
  };
}

describe("migrate to v4", () => {
  it("keeps tasks with their kind, weight, checklist and completion", () => {
    const s = migrate(v1Fixture(), NOW);
    expect(s.schemaVersion).toBe(4);
    const d = s.tasks.find((t) => t.id === "d1")!;
    expect(d).toMatchObject({ kind: "routine", weight: 3, completedDay: "2026-12-16", repeat: { type: "daily" } });
    expect(d.checklist).toEqual([{ id: "s", title: "Step", done: true }]);
    expect(s.tasks.find((t) => t.id === "w1")!.kind).toBe("weekly");
    expect(s.tasks.find((t) => t.id === "st")).toMatchObject({ kind: "todo", projectId: "c1", dueDate: null });
    expect(s.tasks.find((t) => t.id === "sd")).toMatchObject({ kind: "todo", dueDate: "2026-12-20", notes: "note" });
  });
  it("turns campaigns into projects", () => {
    expect(migrate(v1Fixture(), NOW).projects).toEqual([
      { id: "c1", title: "Camp", notes: "Sub", archived: false, createdAt: new Date(0).toISOString() },
    ]);
  });
  it("keeps streak, caps shields at 3, keeps name and totals", () => {
    const p = migrate(v1Fixture(), NOW).profile;
    expect(p).toEqual({ name: "Omar", streakDays: 6, bestStreak: 9, streakShields: 3, totalDone: 12, totalFocusMinutes: 40 });
  });
  it("keeps settings and adds new ones", () => {
    const st = migrate(v1Fixture(), NOW).settings;
    expect(st).toMatchObject({ dailyResetHour: 5, dailyCapsuleEnabled: false, theme: "system", onboarded: true });
  });
  it("drops every reward field", () => {
    const s = migrate(v1Fixture(), NOW) as unknown as Record<string, unknown>;
    expect(Object.keys(s).sort()).toEqual(
      ["history", "lastDailyCycle", "lastWeeklyCycle", "profile", "projects", "schemaVersion", "settings", "tasks"]
    );
  });
  it("converts history entries", () => {
    expect(migrate(v1Fixture(), NOW).history).toEqual([{ cycleDate: "2026-12-15", percent: 80, tasksDone: 3, focusMinutes: 10 }]);
  });
  it("leaves a v4 save as it is", () => {
    const once = migrate(v1Fixture(), NOW);
    expect(migrate(JSON.parse(JSON.stringify(once)), NOW)).toEqual(once);
  });
  it("rejects data that isn't a save", () => {
    expect(() => migrate({ hello: 1 }, NOW)).toThrow();
    expect(() => migrate([], NOW)).toThrow();
  });
});
