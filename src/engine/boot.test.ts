import { describe, expect, it } from "vitest";
import { bootState } from "./boot";
import { makeQuest, makeState } from "./testUtils";

const NOW = new Date(2026, 11, 16, 12, 0);

describe("bootState", () => {
  it("returns null for a fresh install so onboarding can run", () => {
    expect(bootState(null, NOW)).toBeNull();
  });
  it("migrates and rolls over a saved game", () => {
    const old = makeState(new Date(2026, 11, 14, 12), [makeQuest()]);
    old.profile.streakShields = 0;
    old.profile.streakDays = 3;
    const s = bootState(JSON.stringify(old), NOW)!;
    expect(s.lastDailyCycle).toBe("2026-12-16");
    expect(s.profile.streakDays).toBe(0);
  });
  it("throws a readable error on corrupt saves", () => {
    expect(() => bootState("{not json", NOW)).toThrow(/save/i);
  });
});
