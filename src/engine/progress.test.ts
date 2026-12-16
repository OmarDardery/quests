import { describe, expect, it } from "vitest";
import { dailyProgress, isBounty, todayPool } from "./progress";
import { makeQuest, makeState } from "./testUtils";

const NOW = new Date(2026, 11, 16, 12, 0); // Wed 2026-12-16

describe("todayPool", () => {
  it("includes dailies scheduled today and side missions due today only", () => {
    const s = makeState(NOW, [
      makeQuest({ id: "a" }),
      makeQuest({ id: "b", repeat: { type: "weekdays", days: [0] } }),
      makeQuest({ id: "c", kind: "side", repeat: null, dueDate: "2026-12-16" }),
      makeQuest({ id: "d", kind: "side", repeat: null, dueDate: "2026-12-10" }),
      makeQuest({ id: "e", kind: "side", repeat: null, dueDate: null }),
    ]);
    expect(todayPool(s, NOW).map((q) => q.id)).toEqual(["a", "c"]);
  });
});

describe("dailyProgress", () => {
  it("weights by activity points", () => {
    const s = makeState(NOW, [
      makeQuest({ id: "a", activityPoints: 40, completedDay: "2026-12-16", claimedAt: "x", completedAt: "x" }),
      makeQuest({ id: "b", activityPoints: 20 }),
    ]);
    expect(dailyProgress(s, NOW)).toMatchObject({ earned: 40, total: 60, percent: 67, remaining: 1, restDay: false });
  });
  it("is a rest day when nothing is scheduled", () => {
    const s = makeState(NOW, [makeQuest({ repeat: { type: "weekdays", days: [0] } })]);
    expect(dailyProgress(s, NOW)).toMatchObject({ total: 0, restDay: true, remaining: 0 });
  });
  it("adds Reserve percent, capped at 100", () => {
    const s = makeState(NOW, [makeQuest({ activityPoints: 20 }), makeQuest({ id: "b", activityPoints: 20, completedDay: "2026-12-16", claimedAt: "x", completedAt: "x" })]);
    s.dailyReservePercent = 25;
    expect(dailyProgress(s, NOW).percent).toBe(75);
    s.dailyReservePercent = 75;
    expect(dailyProgress(s, NOW).percent).toBe(100);
  });
});

describe("isBounty", () => {
  it("marks undone side missions past their due date", () => {
    expect(isBounty(makeQuest({ kind: "side", dueDate: "2026-12-15" }), NOW, 4)).toBe(true);
    expect(isBounty(makeQuest({ kind: "side", dueDate: "2026-12-16" }), NOW, 4)).toBe(false);
    expect(isBounty(makeQuest({ kind: "side", dueDate: "2026-12-15", claimedAt: "x", completedDay: "2026-12-15" }), NOW, 4)).toBe(false);
  });
});
