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

describe("migrate to v6", () => {
  it("turns routines into repeating tasks and side jobs into dated one-offs", () => {
    const s = migrate(v1Fixture(), NOW);
    expect(s.schemaVersion).toBe(6);
    const d = s.tasks.find((t) => t.id === "d1")!;
    expect(d).toMatchObject({ repeat: { every: 1, unit: "day", weekdays: [] }, date: "2026-12-16", completedDay: "2026-12-16" });
    expect(d.subtasks).toEqual([{ id: "s", title: "Step", done: true }]);
    expect(s.tasks.find((t) => t.id === "w1")!.repeat).toEqual({ every: 1, unit: "week", weekdays: [0] });
    const sd = s.tasks.find((t) => t.id === "sd")!;
    expect(sd).toMatchObject({ repeat: null, date: "2026-12-20" });
    expect(s.notes.find((n) => n.id === sd.noteIds[0])).toMatchObject({ title: "Side", body: "note" });
  });
  it("turns campaigns into lists and puts routines in a Routine list", () => {
    const s = migrate(v1Fixture(), NOW);
    expect(s.lists.map((l) => l.name)).toEqual(["Camp", "Routine"]);
    expect(s.tasks.find((t) => t.id === "st")!.listId).toBe("c1");
    const routine = s.lists.find((l) => l.name === "Routine")!;
    expect(s.tasks.find((t) => t.id === "d1")!.listId).toBe(routine.id);
    expect(s.tasks.find((t) => t.id === "sd")!.listId).toBeNull();
  });
  it("keeps only the name from the profile", () => {
    expect(migrate(v1Fixture(), NOW).profile).toEqual({ name: "Omar" });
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
  it("drops score history and starts an empty log", () => {
    const s = migrate(v1Fixture(), NOW);
    expect("history" in s).toBe(false);
    expect(s.log).toEqual([]);
  });
  it("leaves a v6 save as it is", () => {
    const once = migrate(v1Fixture(), NOW);
    expect(migrate(JSON.parse(JSON.stringify(once)), NOW)).toEqual(once);
  });
  it("older saves get the quests palette", () => {
    const once = JSON.parse(JSON.stringify(migrate(v1Fixture(), NOW)));
    delete once.settings.palette;
    delete once.settings.systemColors;
    const v6 = migrate(once, NOW);
    expect(v6.settings.palette).toBe("quests");
    expect(v6.settings.systemColors).toBeNull();
    expect(migrate(v1Fixture(), NOW).settings.palette).toBe("quests");
  });
  it("older saves get planner defaults", () => {
    const once = JSON.parse(JSON.stringify(migrate(v1Fixture(), NOW)));
    delete once.settings.planner;
    delete once.disruptions;
    const v6 = migrate(once, NOW);
    expect(v6.settings.planner.enabled).toBe(false);
    expect(v6.settings.planner.wake).toBe("07:00");
    expect(v6.disruptions).toEqual([]);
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
  it("moves top-pill users to the Live Update (no floating bubble)", () => {
    const now = new Date("2026-12-18T12:00:00");
    const v5 = { schemaVersion: 5, profile: { name: "", streakDays: 0, bestStreak: 0, streakShields: 2, totalDone: 0 }, settings: { dailyResetHour: 4, islandEnabled: true }, lastDailyCycle: "2026-12-18", tasks: [], lists: [], history: [] };
    expect(migrate(v5, now).settings.islandEnabled).toBe(false);
  });
  it("keeps the bubble for bubble users, and drops the style", () => {
    const now = new Date("2026-12-18T12:00:00");
    const v6 = migrate({ schemaVersion: 5, profile: { name: "" }, settings: { dailyResetHour: 4 }, lastDailyCycle: "2026-12-18", tasks: [], lists: [], history: [] }, now) as unknown as Record<string, unknown>;
    const bubble = { ...v6, settings: { ...(v6.settings as object), islandEnabled: true, islandStyle: "bubble" } };
    const pill = { ...v6, settings: { ...(v6.settings as object), islandEnabled: true, islandStyle: "pill" } };
    expect(migrate(bubble, now).settings.islandEnabled).toBe(true);
    expect(migrate(pill, now).settings.islandEnabled).toBe(false);
    expect("islandStyle" in migrate(bubble, now).settings).toBe(false);
  });
  it("defaults the island's alerts and auto-hide for older saves", () => {
    const now = new Date("2026-12-18T12:00:00");
    const v5 = { schemaVersion: 5, profile: { name: "", streakDays: 0, bestStreak: 0, streakShields: 2, totalDone: 0 }, settings: { dailyResetHour: 4 }, lastDailyCycle: "2026-12-18", tasks: [], lists: [], history: [] };
    expect(migrate(v5, now).settings).toMatchObject({
      islandAlerts: true, islandHideFullscreen: true, islandHideWhenDone: false,
      briefEnabled: true, briefTime: "08:00", checkEnabled: true, checkTime: "21:00",
    });
  });
});

describe("v5 to v6", () => {
  const v5 = () => ({
    schemaVersion: 5,
    profile: { name: "Sam", streakDays: 12, bestStreak: 20, streakShields: 2, totalDone: 300 },
    settings: { dailyResetHour: 4, palette: "plum" },
    lastDailyCycle: "2026-12-18",
    lists: [],
    history: [{ cycleDate: "2026-12-17", percent: 100, tasksDone: 4 }],
    disruptions: [],
    tasks: [
      { id: "a", title: "Pay rent", notes: "Pay Ali for rent, IBAN 123", listId: null, date: "2026-12-20", time: null, repeat: null, subtasks: [], completedDay: null, completedAt: null, createdAt: "2026-12-01T00:00:00.000Z" },
      { id: "b", title: "Dishes", notes: "", listId: null, date: null, time: null, repeat: null, subtasks: [], completedDay: null, completedAt: null, createdAt: "2026-12-01T00:00:00.000Z" },
    ],
  });
  it("v5 save migrates to 6", () => {
    const s = migrate(v5(), NOW);
    expect(s.schemaVersion).toBe(6);
    expect(s.profile).toEqual({ name: "Sam" });
    expect("history" in s).toBe(false);
    expect(s.notes).toHaveLength(1);
    expect(s.notes[0]).toMatchObject({ title: "Pay rent", body: "Pay Ali for rent, IBAN 123", createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z" });
    const [a, b] = s.tasks;
    expect(a.noteIds).toEqual([s.notes[0].id]);
    expect(b.noteIds).toEqual([]);
    expect(s.tasks.every((t) => t.haunt === null && !("notes" in t))).toBe(true);
    expect(s.log).toEqual([]);
    expect(s.settings.keepFinishedDays).toBe(90);
    expect(s.settings.palette).toBe("plum");
  });
  it("v6 save loads unchanged", () => {
    const once = JSON.parse(JSON.stringify(migrate(v5(), NOW)));
    expect(migrate(JSON.parse(JSON.stringify(once)), NOW)).toEqual(once);
  });
  it("v4 saves reach 6 with only a name", () => {
    const v4 = { schemaVersion: 4, profile: { name: "A", streakDays: 3 }, settings: {}, lastDailyCycle: "2026-12-16", projects: [], history: [], tasks: [] };
    const s = migrate(v4, NOW);
    expect(s.schemaVersion).toBe(6);
    expect(s.profile).toEqual({ name: "A" });
  });

  describe("2.2: Live Update settings and focus", () => {
  it("a 2.1 save gets Live Update defaults and no focus", () => {
    const v21 = JSON.parse(JSON.stringify(migrate(v5(), NOW)));
    delete v21.settings.live;
    delete v21.focus;
    const s = migrate(v21, NOW);
    expect(s.settings.live).toEqual({ promote: "matters", lockScreen: "full", style: "timeline", calendar: false, focusMinutes: 25 });
    expect(s.focus).toBeNull();
  });
  it("keeps a running focus and partial live settings", () => {
    const v = JSON.parse(JSON.stringify(migrate(v5(), NOW)));
    v.settings.live = { promote: "always" };
    v.focus = { taskId: "a", stepId: null, title: "Pay rent", minutes: 25, endsAt: 123, pausedLeft: null };
    const s = migrate(v, NOW);
    expect(s.settings.live).toMatchObject({ promote: "always", lockScreen: "full", focusMinutes: 25 });
    expect(s.focus).toMatchObject({ taskId: "a", endsAt: 123 });
  });
});
});
