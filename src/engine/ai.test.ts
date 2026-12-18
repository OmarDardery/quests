import { describe, expect, it } from "vitest";
import { buildBrainDumpPrompt, buildBreakdownPrompt, parseTasksReply, parseObjectivesReply, providerUrl } from "./ai";
import { TaskList } from "../types/quests";

const lists: TaskList[] = [{ id: "l1", name: "Chores", color: "orange", icon: "home", createdAt: "" }];

describe("parseTasksReply", () => {
  it("extracts tasks from a fenced JSON block, tolerating prose and trailing commas", () => {
    const reply = `Sure!

\`\`\`json
{"tasks": [
  {"title": "Do laundry", "list": "chores", "repeat": {"every": 1, "unit": "week", "weekdays": [5, 2]}, "subtasks": ["Wash", "Fold",]},
  {"title": "Call dentist", "date": "2026-12-18", "time": "9:30"},
]}
\`\`\`
Good luck!`;
    const { tasks, skipped } = parseTasksReply(reply, "2026-12-16", { lists });
    expect(skipped).toBe(0);
    expect(tasks[0]).toMatchObject({ title: "Do laundry", listId: "l1", date: "2026-12-16", repeat: { every: 1, unit: "week", weekdays: [2, 5] }, subtasks: ["Wash", "Fold"] });
    expect(tasks[1]).toMatchObject({ title: "Call dentist", date: "2026-12-18", time: "09:30", repeat: null, listId: null });
  });
  it("skips items without a title and counts them", () => {
    const { tasks, skipped } = parseTasksReply(`[{"title": "Ok"}, {"list": "x"}, "junk"]`);
    expect(tasks.map((m) => m.title)).toEqual(["Ok"]);
    expect(skipped).toBe(2);
  });
  it("drops unknown repeat units and invalid dates", () => {
    const { tasks } = parseTasksReply(`[{"title":"X","repeat":{"unit":"hour"},"date":"tomorrow"}]`);
    expect(tasks[0]).toMatchObject({ repeat: null, date: null });
  });
  it("throws a helpful error when no JSON is present", () => {
    expect(() => parseTasksReply("I can't help with that")).toThrow(/couldn't find/i);
  });
});

describe("parseObjectivesReply", () => {
  it("reads a JSON list or falls back to bullet lines", () => {
    expect(parseObjectivesReply('```json\n{"subtasks": ["a", "b"]}\n```')).toEqual(["a", "b"]);
    expect(parseObjectivesReply("Steps:\n- Gather supplies\n2. Start\n* Finish")).toEqual(["Gather supplies", "Start", "Finish"]);
  });
});

describe("prompts", () => {
  it("embeds the user's text, today's date and the schema", () => {
    const p = buildBrainDumpPrompt("laundry, call mom", "2026-12-16", { lists });
    expect(p).toContain("laundry, call mom");
    expect(p).toContain("2026-12-16");
    expect(p).toContain('"tasks"');
    expect(p).toContain("Chores");
  });
  it("asks for subtask steps for a task", () => {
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
