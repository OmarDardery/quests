import { describe, expect, it } from "vitest";
import { buildBrainDumpPrompt, buildBreakdownPrompt, parseMissionsReply, parseObjectivesReply, providerUrl } from "./ai";

describe("parseMissionsReply", () => {
  it("extracts missions from a fenced JSON block surrounded by prose, tolerating trailing commas", () => {
    const reply = `Sure! Here's your board:

\`\`\`json
{"missions": [
  {"title": "Do laundry", "kind": "daily", "repeat": {"type": "weekdays", "days": [2, 5]}, "slot": "evening", "rarity": 4, "weight": "heavy", "objectives": ["Wash", "Fold",]},
  {"title": "Call dentist", "kind": "side", "dueDate": "2026-12-18"},
]}
\`\`\`
Good luck!`;
    const { missions, skipped } = parseMissionsReply(reply);
    expect(skipped).toBe(0);
    expect(missions).toHaveLength(2);
    expect(missions[0]).toMatchObject({
      title: "Do laundry", kind: "daily", slot: "evening", rarity: 4, activityPoints: 40,
      repeat: { type: "weekdays", days: [2, 5] }, subObjectives: ["Wash", "Fold"],
    });
    expect(missions[1]).toMatchObject({ title: "Call dentist", kind: "side", dueDate: "2026-12-18", repeat: null });
  });

  it("skips items without a title and counts them", () => {
    const { missions, skipped } = parseMissionsReply(`[{"title": "Ok"}, {"kind": "daily"}, "junk"]`);
    expect(missions.map((m) => m.title)).toEqual(["Ok"]);
    expect(skipped).toBe(2);
  });

  it("defaults unknown repeat types to every day and clamps rarity", () => {
    const { missions } = parseMissionsReply(`{"missions":[{"title":"X","kind":"daily","repeat":{"type":"hourly"},"rarity":9}]}`);
    expect(missions[0].repeat).toEqual({ type: "daily" });
    expect(missions[0].rarity).toBe(5);
  });

  it("drops invalid dates and weekdays", () => {
    const { missions } = parseMissionsReply(`[{"title":"A","kind":"side","dueDate":"tomorrow"},{"title":"B","kind":"daily","repeat":{"type":"weekdays","days":[9,1,"x"]}}]`);
    expect(missions[0].dueDate).toBeNull();
    expect(missions[1].repeat).toEqual({ type: "weekdays", days: [1] });
  });

  it("throws a helpful error when no JSON is present", () => {
    expect(() => parseMissionsReply("I can't help with that")).toThrow(/couldn't find/i);
  });
});

describe("parseObjectivesReply", () => {
  it("reads a JSON list or falls back to bullet lines", () => {
    expect(parseObjectivesReply('```json\n{"objectives": ["a", "b"]}\n```')).toEqual(["a", "b"]);
    expect(parseObjectivesReply("Steps:\n- Gather supplies\n2. Start\n* Finish")).toEqual(["Gather supplies", "Start", "Finish"]);
  });
});

describe("prompts", () => {
  it("embeds the user's text, today's date and the schema", () => {
    const p = buildBrainDumpPrompt("laundry, call mom", "2026-12-16");
    expect(p).toContain("laundry, call mom");
    expect(p).toContain("2026-12-16");
    expect(p).toContain('"missions"');
  });
  it("asks for objectives for a mission", () => {
    expect(buildBreakdownPrompt("Move house", "next month")).toContain("Move house");
  });
});

describe("providerUrl", () => {
  it("prefills short prompts", () => {
    expect(providerUrl("claude", "hi there")).toBe("https://claude.ai/new?q=hi%20there");
    expect(providerUrl("chatgpt", "hi")).toBe("https://chatgpt.com/?q=hi");
  });
  it("returns null for prompts too long for a URL", () => {
    expect(providerUrl("claude", "x".repeat(3000))).toBeNull();
  });
});
