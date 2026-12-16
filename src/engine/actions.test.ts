import { describe, expect, it } from "vitest";
import * as A from "./actions";
import { makeQuest, makeState } from "./testUtils";

const NOW = new Date(2026, 11, 16, 12, 0);

describe("completeMission", () => {
  it("passes and pays out in one tap", () => {
    const s = makeState(NOW, [makeQuest({ id: "a", shardReward: 30, xpReward: 70 }), makeQuest({ id: "b" })]);
    const before = s.profile.shards;
    const r = A.completeMission(s, NOW, "a");
    const q = r.state.quests.find((x) => x.id === "a")!;
    expect(q.completedAt).not.toBeNull();
    expect(q.claimedAt).not.toBeNull();
    expect(q.completedDay).toBe("2026-12-16");
    expect(r.state.profile.shards).toBe(before + 30);
    expect(r.rewards?.xp).toBe(70);
    expect(r.events).toContain("mission-passed");
    expect(r.events).not.toContain("day-cleared");
    expect(s.quests[0].completedAt).toBeNull(); // input untouched
  });
  it("announces day cleared when the last mission of the day passes", () => {
    const s = makeState(NOW, [makeQuest({ id: "a" })]);
    expect(A.completeMission(s, NOW, "a").events).toContain("day-cleared");
  });
  it("boosts bounty payouts by 50%", () => {
    const s = makeState(NOW, [makeQuest({ id: "a", kind: "side", repeat: null, dueDate: "2026-12-10", shardReward: 30, xpReward: 20 })]);
    const r = A.completeMission(s, NOW, "a");
    expect(r.rewards?.shards).toBe(45);
    expect(r.rewards?.xp).toBe(30);
  });
  it("refuses a mission that already passed", () => {
    const s = A.completeMission(makeState(NOW, [makeQuest({ id: "a" })]), NOW, "a").state;
    expect(() => A.completeMission(s, NOW, "a")).toThrow();
  });
  it("counts a 01:00 completion toward the previous cycle day", () => {
    const late = new Date(2026, 11, 17, 1, 0);
    const s = makeState(NOW, [makeQuest({ id: "a" })]);
    expect(A.completeMission(s, late, "a").state.quests[0].completedDay).toBe("2026-12-16");
  });
  it("adds weekly points for weekly missions", () => {
    const s = makeState(NOW, [makeQuest({ id: "w", kind: "weekly", repeat: null, activityPoints: 150 })]);
    expect(A.completeMission(s, NOW, "w").state.weeklyActivityPoints).toBe(150);
  });
});

describe("stepMission", () => {
  it("completes and pays once on reaching the target", () => {
    let s = makeState(NOW, [makeQuest({ id: "a", targetCount: 2, shardReward: 30 })]);
    const start = s.profile.shards;
    let r = A.stepMission(s, NOW, "a", 1);
    expect(r.events).toEqual([]);
    r = A.stepMission(r.state, NOW, "a", 1);
    expect(r.events).toContain("mission-passed");
    expect(r.state.profile.shards).toBe(start + 30);
    s = r.state;
    expect(() => A.stepMission(s, NOW, "a", -1)).toThrow();
  });
});

describe("toggleObjective", () => {
  it("passes the mission when every objective is checked", () => {
    const q = makeQuest({ id: "a", kind: "story", repeat: null, subObjectives: [
      { id: "s1", title: "x", completed: false, bankedEncounter: false },
      { id: "s2", title: "y", completed: false, bankedEncounter: false },
    ] });
    let r = A.toggleObjective(makeState(NOW, [q]), NOW, "a", "s1");
    expect(r.events).toEqual([]);
    r = A.toggleObjective(r.state, NOW, "a", "s2");
    expect(r.events).toContain("mission-passed");
  });
});

describe("chests", () => {
  it("unlocks by percent of today's missions", () => {
    const s = makeState(NOW, [makeQuest({ id: "a", activityPoints: 40 }), makeQuest({ id: "b", activityPoints: 20 })]);
    const r = A.completeMission(s, NOW, "a");
    expect(r.events).toContain("chest-ready");
    const opened = A.claimChest(r.state, NOW, false, 60);
    expect(opened.state.dailyChests.find((c) => c.threshold === 60)!.claimed).toBe(true);
    expect(() => A.claimChest(r.state, NOW, false, 80)).toThrow();
  });
  it("opens every ready crate at once", () => {
    const s = A.completeMission(makeState(NOW, [makeQuest({ id: "a" })]), NOW, "a").state;
    const r = A.claimAllChests(s, NOW);
    expect(r.state.dailyChests.every((c) => c.claimed)).toBe(true);
    expect(r.rewards?.tickets).toBe(1);
  });
});

describe("reserve", () => {
  it("adds 25% to today's progress", () => {
    const s = makeState(NOW, [makeQuest({ id: "a" })]);
    const r = A.redeemReserve(s, NOW);
    expect(r.state.dailyReservePercent).toBe(25);
    expect(r.state.profile.encounterPoints).toBe(0);
    expect(() => A.redeemReserve(r.state, NOW)).toThrow();
  });
});

describe("check-in", () => {
  it("allows one check-in per day", () => {
    const r = A.claimCheckIn(makeState(NOW), NOW);
    expect(r.state.profile.checkInDay).toBe(1);
    expect(() => A.claimCheckIn(r.state, NOW)).toThrow();
  });
});

describe("performWarp", () => {
  it("gives a 5-star on a low roll and resets pity", () => {
    const s = makeState(NOW);
    s.profile.pity5 = 20;
    const r = A.performWarp(s, NOW, 1, () => 0.001);
    expect(r.results[0].item.rarity).toBe(5);
    expect(r.state.profile.pity5).toBe(0);
    expect(r.state.profile.warpTickets).toBe(2);
  });
  it("needs enough tickets", () => {
    expect(() => A.performWarp(makeState(NOW), NOW, 10, () => 0.5)).toThrow();
  });
});

describe("equipCosmetic", () => {
  it("refuses items the player does not own", () => {
    expect(() => A.equipCosmetic(makeState(NOW), NOW, "theme-lavender-ink")).toThrow();
  });
});

describe("quickAdd", () => {
  it("adds a side mission due today that appears in today's pool", () => {
    const r = A.quickAdd(makeState(NOW), NOW, "  Buy milk ", "side");
    const q = r.state.quests[0];
    expect(q.title).toBe("Buy milk");
    expect(q.kind).toBe("side");
    expect(q.dueDate).toBe("2026-12-16");
  });
  it("adds an every-day daily", () => {
    const q = A.quickAdd(makeState(NOW), NOW, "Stretch", "daily").state.quests[0];
    expect(q.repeat).toEqual({ type: "daily" });
  });
  it("rejects empty titles", () => {
    expect(() => A.quickAdd(makeState(NOW), NOW, "   ", "daily")).toThrow();
  });
});

describe("upsertQuest", () => {
  it("derives rewards from rarity and keeps progress when editing", () => {
    const payload = { id: null, title: "Run", description: "", kind: "daily" as const, campaignId: null,
      realm: "health" as const, rarity: 5, activityPoints: 40, targetCount: 1, subObjectives: ["warm up"],
      focusMinutes: 30, dueDate: null, repeat: { type: "weekdays" as const, days: [0, 2] }, slot: "morning" as const,
      reminderTime: "07:30" };
    const s = A.upsertQuest(makeState(NOW), NOW, payload).state;
    const q = s.quests[0];
    expect(q.shardReward).toBe(40);
    expect(q.xpReward).toBe(90);
    expect(q.reminderTime).toBe("07:30");
    expect(q.subObjectives[0].title).toBe("warm up");
  });
});
