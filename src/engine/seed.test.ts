import { describe, expect, it } from "vitest";
import { createInitialState } from "./seed";
import { cycleDay } from "./dates";

const NOW = new Date(2026, 11, 16, 12, 0);

describe("createInitialState", () => {
  it.each(["student", "work", "home", "fitness"] as const)("gives the %s pack scheduled dailies", (pack) => {
    const s = createInitialState(NOW, pack, "Ace");
    const dailies = s.quests.filter((q) => q.kind === "daily");
    expect(dailies.length).toBeGreaterThanOrEqual(4);
    expect(dailies.every((q) => q.repeat !== null)).toBe(true);
  });
  it("starts players with 2 shields and Night Ops", () => {
    const s = createInitialState(NOW, "blank", "Ace");
    expect(s.profile.streakShields).toBe(2);
    expect(s.profile.equippedTheme).toBe("night-ops");
    expect(s.profile.commanderName).toBe("Ace");
    expect(s.quests).toHaveLength(0);
    expect(s.lastDailyCycle).toBe(cycleDay(NOW, 4));
    expect(s.schemaVersion).toBe(3);
  });
});
