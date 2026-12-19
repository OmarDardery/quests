import { describe, expect, it } from "vitest";
import { createInitialState } from "./seed";

const NOW = new Date(2026, 11, 18, 12, 0);

describe("createInitialState", () => {
  it("creates the chosen lists with example tasks", () => {
    const s = createInitialState(NOW, ["chores", "study"], true, "Ace");
    expect(s.lists.map((l) => l.name)).toEqual(["Chores", "Study"]);
    expect(s.tasks.length).toBeGreaterThan(2);
    expect(s.tasks.every((t) => s.lists.some((l) => l.id === t.listId))).toBe(true);
    expect(s.tasks.filter((t) => t.repeat).every((t) => t.date === "2026-12-18")).toBe(true);
  });
  it("can start with lists but no tasks", () => {
    const s = createInitialState(NOW, ["work"], false);
    expect(s.tasks).toHaveLength(0);
    expect(s.schemaVersion).toBe(6);
    expect(s.profile).toEqual({ name: "" });
    expect(s.notes).toEqual([]);
    expect(s.log).toEqual([]);
  });
});
