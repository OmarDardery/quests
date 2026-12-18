import { describe, expect, it } from "vitest";
import { AI_APPS, AI_INSTRUCTIONS, buildBrainDumpPrompt, looksLikeTasks, parseTasksReply, SKILL_MD } from "./ai";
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

describe("prompts", () => {
  it("embeds the user's text, today's date and the schema", () => {
    const p = buildBrainDumpPrompt("laundry, call mom", "2026-12-16", { lists });
    expect(p).toContain("laundry, call mom");
    expect(p).toContain("2026-12-16");
    expect(p).toContain('"tasks"');
    expect(p).toContain("Chores");
  });
});

describe("looksLikeTasks", () => {
  it("spots an AI reply with a tasks list", () => {
    expect(looksLikeTasks('Here you go\n```json\n{"tasks": [{"title": "A"}]}\n```')).toBe(true);
    expect(looksLikeTasks('[{"title": "A"}]')).toBe(true);
  });
  it("leaves ordinary shared text alone", () => {
    expect(looksLikeTasks("Read this https://example.com")).toBe(false);
    expect(looksLikeTasks('He said "tasks" are hard')).toBe(false);
  });
});

describe("AI apps and the skill", () => {
  it("knows the three apps by package", () => {
    expect(AI_APPS.map((a) => a.pkg)).toEqual(["com.anthropic.claude", "com.openai.chatgpt", "com.google.android.apps.bard"]);
  });
  it("ships a Claude skill with frontmatter and the reply format", () => {
    expect(SKILL_MD).toMatch(/^---\nname: quests-brain-dump\ndescription: .+\n---\n/);
    expect(SKILL_MD).toContain('"tasks"');
    expect(SKILL_MD).toContain("Add to Quests");
    expect(AI_INSTRUCTIONS).toContain('"tasks"');
    expect(AI_INSTRUCTIONS).toContain("Add to Quests");
  });
});
