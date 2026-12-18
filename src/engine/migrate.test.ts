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

describe("migrate to v5", () => {
  it("turns routines into repeating tasks and side jobs into dated one-offs", () => {
    const s = migrate(v1Fixture(), NOW);
    expect(s.schemaVersion).toBe(5);
    const d = s.tasks.find((t) => t.id === "d1")!;
    expect(d).toMatchObject({ repeat: { every: 1, unit: "day", weekdays: [] }, date: "2026-12-16", completedDay: "2026-12-16" });
    expect(d.subtasks).toEqual([{ id: "s", title: "Step", done: true }]);
    expect(s.tasks.find((t) => t.id === "w1")!.repeat).toEqual({ every: 1, unit: "week", weekdays: [0] });
    expect(s.tasks.find((t) => t.id === "sd")).toMatchObject({ repeat: null, date: "2026-12-20", notes: "note" });
  });
  it("turns campaigns into lists and puts routines in a Routine list", () => {
    const s = migrate(v1Fixture(), NOW);
    expect(s.lists.map((l) => l.name)).toEqual(["Camp", "Routine"]);
    expect(s.tasks.find((t) => t.id === "st")!.listId).toBe("c1");
    const routine = s.lists.find((l) => l.name === "Routine")!;
    expect(s.tasks.find((t) => t.id === "d1")!.listId).toBe(routine.id);
    expect(s.tasks.find((t) => t.id === "sd")!.listId).toBeNull();
  });
  it("keeps streak, caps shields at 3, keeps name and totals", () => {
    expect(migrate(v1Fixture(), NOW).profile).toEqual({ name: "Omar", streakDays: 6, bestStreak: 9, streakShields: 3, totalDone: 12 });
  });
  it("keeps settings", () => {
    expect(migrate(v1Fixture(), NOW).settings).toMatchObject({ dailyResetHour: 5, dailyCapsuleEnabled: false, theme: "system", onboarded: true, weekStart: 0 });
  });
  it("maps v4 repeat rules", () => {
    const v4 = {
      schemaVersion: 4, profile: { name: "A" }, settings: {}, lastDailyCycle: "2026-12-16", projects: [], history: [],
      tasks: [
        { id: "m", title: "Bills", kind: "routine", repeat: { type: "monthly", day: 20 } },
        { id: "i", title: "Plants", kind: "routine", repeat: { type: "interval", every: 3, anchor: "2026-12-10" } },
        { id: "w", title: "Gym", kind: "routine", repeat: { type: "weekdays", days: [4, 0] } },
      ],
    };
    const s = migrate(v4, NOW);
    expect(s.tasks[0]).toMatchObject({ repeat: { unit: "month", every: 1 }, date: "2026-11-20" });
    expect(s.tasks[1]).toMatchObject({ repeat: { unit: "day", every: 3 }, date: "2026-12-10" });
    expect(s.tasks[2]).toMatchObject({ repeat: { unit: "week", weekdays: [0, 4] } });
  });
  it("converts history entries", () => {
    expect(migrate(v1Fixture(), NOW).history).toEqual([{ cycleDate: "2026-12-15", percent: 80, tasksDone: 3 }]);
  });
  it("leaves a v5 save as it is", () => {
    const once = migrate(v1Fixture(), NOW);
    expect(migrate(JSON.parse(JSON.stringify(once)), NOW)).toEqual(once);
  });
  it("older saves get the quests palette", () => {
    const once = JSON.parse(JSON.stringify(migrate(v1Fixture(), NOW)));
    delete once.settings.palette;
    delete once.settings.systemColors;
    const v5 = migrate(once, NOW);
    expect(v5.settings.palette).toBe("quests");
    expect(v5.settings.systemColors).toBeNull();
    expect(migrate(v1Fixture(), NOW).settings.palette).toBe("quests");
  });
  it("older saves get planner defaults", () => {
    const once = JSON.parse(JSON.stringify(migrate(v1Fixture(), NOW)));
    delete once.settings.planner;
    delete once.disruptions;
    const v5 = migrate(once, NOW);
    expect(v5.settings.planner.enabled).toBe(false);
    expect(v5.settings.planner.wake).toBe("07:00");
    expect(v5.disruptions).toEqual([]);
    once.settings.planner = { enabled: true, alarm: { enabled: false } };
    const partial = migrate(once, NOW).settings.planner;
    expect(partial.enabled).toBe(true);
    expect(partial.bed).toBe("23:00");
    expect(partial.alarm).toMatchObject({ enabled: false, snoozeMinutes: 9 });
  });
  it("rejects data that isn't a save", () => {
    expect(() => migrate({ hello: 1 }, NOW)).toThrow();
    expect(() => migrate([], NOW)).toThrow();
  });
});

describe("v5 settings", () => {
  it("turns the floating island on for saves made before it existed", () => {
    const now = new Date("2026-12-18T12:00:00");
    const v5 = { schemaVersion: 5, profile: { name: "", streakDays: 0, bestStreak: 0, streakShields: 2, totalDone: 0 }, settings: { dailyResetHour: 4 }, lastDailyCycle: "2026-12-18", tasks: [], lists: [], history: [] };
    expect(migrate(v5, now).settings.islandEnabled).toBe(true);
  });
  it("defaults the island's alerts and auto-hide for older saves", () => {
    const now = new Date("2026-12-18T12:00:00");
    const v5 = { schemaVersion: 5, profile: { name: "", streakDays: 0, bestStreak: 0, streakShields: 2, totalDone: 0 }, settings: { dailyResetHour: 4 }, lastDailyCycle: "2026-12-18", tasks: [], lists: [], history: [] };
    expect(migrate(v5, now).settings).toMatchObject({
      islandAlerts: true, islandHideFullscreen: true, islandHideWhenDone: false, islandStyle: "pill",
      briefEnabled: true, briefTime: "08:00", checkEnabled: true, checkTime: "21:00",
    });
  });
});
