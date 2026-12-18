import { describe, expect, it } from "vitest";
import { dailyProgress, overdue, poolFor, undated, weeklyTasks } from "./progress";
import { makeState, makeTask } from "./testUtils";

const NOW = new Date(2026, 11, 16, 12, 0); // Wed
const TODAY = "2026-12-16";

describe("progress", () => {
  it("weights tasks light/normal/heavy as 10/20/40", () => {
    const s = makeState(NOW, [
      makeTask({ id: "a", weight: 1, completedDay: TODAY, completedAt: "x" }),
      makeTask({ id: "b", weight: 3 }),
    ]);
    const p = dailyProgress(s, NOW);
    expect(p.total).toBe(50);
    expect(p.earned).toBe(10);
    expect(p.percent).toBe(20);
    expect(p.remaining).toBe(1);
  });
  it("counts to-dos due today but not undated or overdue ones", () => {
    const s = makeState(NOW, [
      makeTask({ id: "due", kind: "todo", repeat: null, dueDate: TODAY }),
      makeTask({ id: "none", kind: "todo", repeat: null, dueDate: null }),
      makeTask({ id: "late", kind: "todo", repeat: null, dueDate: "2026-12-10" }),
    ]);
    expect(poolFor(s, TODAY).map((t) => t.id)).toEqual(["due"]);
    expect(overdue(s, NOW).map((t) => t.id)).toEqual(["late"]);
    expect(undated(s).map((t) => t.id)).toEqual(["none"]);
  });
  it("is a rest day when nothing is scheduled", () => {
    const s = makeState(NOW, [makeTask({ repeat: { type: "weekdays", days: [0] } })]);
    expect(dailyProgress(s, NOW).restDay).toBe(true);
  });
  it("keeps weekly tasks out of the daily pool", () => {
    const s = makeState(NOW, [makeTask({ id: "w", kind: "weekly", repeat: null })]);
    expect(poolFor(s, TODAY)).toHaveLength(0);
    expect(weeklyTasks(s).map((t) => t.id)).toEqual(["w"]);
  });
});
