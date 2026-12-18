import { describe, expect, it } from "vitest";
import { createInitialState } from "./seed";
import { cycleDay } from "./dates";

const NOW = new Date(2026, 11, 16, 12, 0);

describe("createInitialState", () => {
  it.each(["student", "work", "home", "fitness"] as const)("gives the %s kit scheduled routines", (pack) => {
    const s = createInitialState(NOW, pack, "Ace");
    const routines = s.tasks.filter((t) => t.kind === "routine");
    expect(routines.length).toBeGreaterThanOrEqual(4);
    expect(routines.every((t) => t.repeat !== null)).toBe(true);
  });
  it("starts with 2 shields, the given name and no tasks for the blank kit", () => {
    const s = createInitialState(NOW, "blank", "Ace");
    expect(s.profile).toEqual({ name: "Ace", streakDays: 0, bestStreak: 0, streakShields: 2, totalDone: 0, totalFocusMinutes: 0 });
    expect(s.tasks).toHaveLength(0);
    expect(s.projects).toHaveLength(0);
    expect(s.lastDailyCycle).toBe(cycleDay(NOW, 4));
    expect(s.schemaVersion).toBe(4);
    expect(s.settings.theme).toBe("system");
  });
});
