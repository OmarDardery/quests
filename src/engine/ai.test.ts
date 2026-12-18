import { describe, expect, it } from "vitest";
import { buildBrainDumpPrompt, buildBreakdownPrompt, parseTasksReply, parseObjectivesReply, providerUrl } from "./ai";

describe("parseTasksReply", () => {
  it("extracts missions from a fenced JSON block surrounded by prose, tolerating trailing commas", () => {
    const reply = `Sure! Here's your board:

\`\`\`json
{"tasks": [
  {"title": "Do laundry", "kind": "routine", "repeat": {"type": "weekdays", "days": [2, 5]}, "slot": "evening", "weight": "heavy", "checklist": ["Wash", "Fold",]},
  {"title": "Call dentist", "kind": "todo", "dueDate": "2026-12-18"},
]}
\`\`\`
Good luck!`;
    const { tasks, skipped } = parseTasksReply(reply);
    expect(skipped).toBe(0);
    expect(tasks).toHaveLength(2);
    expect(tasks[0]).toMatchObject({
      title: "Do laundry", kind: "routine", slot: "evening", weight: 3,
      repeat: { type: "weekdays", days: [2, 5] }, checklist: ["Wash", "Fold"],
    });
    expect(tasks[1]).toMatchObject({ title: "Call dentist", kind: "todo", dueDate: "2026-12-18", repeat: null });
  });

  it("skips items without a title and counts them", () => {
    const { tasks, skipped } = parseTasksReply(`[{"title": "Ok"}, {"kind": "routine"}, "junk"]`);
    expect(tasks.map((m) => m.title)).toEqual(["Ok"]);
    expect(skipped).toBe(2);
  });

  it("defaults unknown repeat types to every day and unknown weights to normal", () => {
    const { tasks } = parseTasksReply(`{"tasks":[{"title":"X","kind":"routine","repeat":{"type":"hourly"},"weight":"huge"}]}`);
    expect(tasks[0].repeat).toEqual({ type: "daily" });
    expect(tasks[0].weight).toBe(2);
  });
  it("still reads older replies that use missions/daily/side", () => {
    const { tasks } = parseTasksReply(`{"missions":[{"title":"A","kind":"daily"},{"title":"B","kind":"side"}]}`);
    expect(tasks.map((t) => t.kind)).toEqual(["routine", "todo"]);
  });

  it("drops invalid dates and weekdays", () => {
    const { tasks } = parseTasksReply(`[{"title":"A","kind":"todo","dueDate":"tomorrow"},{"title":"B","kind":"routine","repeat":{"type":"weekdays","days":[9,1,"x"]}}]`);
    expect(tasks[0].dueDate).toBeNull();
    expect(tasks[1].repeat).toEqual({ type: "weekdays", days: [1] });
  });

  it("throws a helpful error when no JSON is present", () => {
    expect(() => parseTasksReply("I can't help with that")).toThrow(/couldn't find/i);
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
    expect(p).toContain('"tasks"');
  });
  it("asks for checklist steps for a task", () => {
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
