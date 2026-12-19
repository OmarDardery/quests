import { describe, expect, it } from "vitest";
import { completeTask, uncompleteTask } from "./actions";
import { addDays } from "./dates";
import { drainLog, exportBackup, historyDays, pruneHistory, splitBackup } from "./history";
import { applyRollover } from "./rollover";
import { makeState, makeTask, oneOff } from "./testUtils";
import { LogEntry } from "../types/quests";

const NOW = new Date(2026, 11, 18, 12, 0);
const TODAY = "2026-12-18";
const entry = (day: string, taskId = "x", at = `${day}T10:00:00.000Z`): LogEntry => ({ day, taskId, title: `T ${day}`, listId: null, at });
const ago = (n: number) => addDays(TODAY, -n);

describe("completion log", () => {
  it("complete logs an entry", () => {
    let s = makeState(NOW, [oneOff({ id: "a", title: "Call mum", listId: "l1" }), makeTask({ id: "b", title: "Gym" })]);
    s = completeTask(s, NOW, "a").state;
    s = completeTask(s, NOW, "b").state;
    expect(s.log).toEqual([
      { day: TODAY, taskId: "a", title: "Call mum", listId: "l1", at: NOW.toISOString() },
      { day: TODAY, taskId: "b", title: "Gym", listId: null, at: NOW.toISOString() },
    ]);
  });
  it("uncomplete only removes today's entry", () => {
    let s = makeState(NOW, [makeTask({ id: "a" })]);
    s.log = [entry(ago(1), "a")];
    s = completeTask(s, NOW, "a").state;
    s = uncompleteTask(s, NOW, "a").state;
    expect(s.log).toEqual([entry(ago(1), "a")]);
  });
  it("log is capped at 60 days in state", () => {
    const s = makeState(new Date(2026, 11, 17, 12));
    s.log = [entry(addDays(TODAY, -61)), entry(addDays(TODAY, -60)), entry(ago(1))];
    applyRollover(s, NOW);
    expect(s.log.map((e) => e.day)).toEqual([addDays(TODAY, -60), ago(1)]);
  });
});

describe("history file", () => {
  it("drainLog moves all but today", () => {
    const s = makeState(NOW);
    s.log = [entry(ago(2)), entry(ago(1)), entry(TODAY)];
    const r = drainLog(s, [entry(ago(5))], TODAY)!;
    expect(r.state.log).toEqual([entry(TODAY)]);
    expect(r.history.map((e) => e.day)).toEqual([ago(5), ago(2), ago(1)]);
    s.log = [entry(TODAY)];
    expect(drainLog(s, [], TODAY)).toBeNull();
  });
  it("drainLog skips entries history already has", () => {
    const s = makeState(NOW);
    s.log = [entry(ago(1)), entry(ago(1), "z")];
    const r = drainLog(s, [entry(ago(1))], TODAY)!;
    expect(r.history).toEqual([entry(ago(1)), entry(ago(1), "z")]);
    expect(r.state.log).toEqual([]);
  });
  it("pruneHistory keeps the setting", () => {
    const h = [entry(ago(400)), entry(ago(100)), entry(ago(40)), entry(ago(10))];
    expect(pruneHistory(h, 90, TODAY)).toHaveLength(2);
    expect(pruneHistory(h, 30, TODAY)).toHaveLength(1);
    expect(pruneHistory(h, 365, TODAY)).toHaveLength(3);
    expect(pruneHistory(h, null, TODAY)).toHaveLength(4);
    expect(pruneHistory(h, 0, TODAY)).toHaveLength(0);
  });
  it("historyDays pages by 30 days", () => {
    const h = Array.from({ length: 44 }, (_, i) => entry(ago(i + 1)));
    const first = historyDays(h, [entry(TODAY, "y")], TODAY, 30);
    expect(first).toHaveLength(30);
    expect(first[0]).toEqual({ day: TODAY, entries: [entry(TODAY, "y")] });
    expect(first[29].day).toBe(ago(29));
    const next = historyDays(h, [], ago(30), 30);
    expect(next.map((d) => d.day)).toEqual(Array.from({ length: 15 }, (_, i) => ago(30 + i)));
  });
  it("backup round-trips history", () => {
    const s = makeState(NOW, [oneOff({ id: "a" })]);
    const h = [entry(ago(3)), entry(ago(1))];
    const back = splitBackup(exportBackup(s, h));
    expect(back.state).toEqual(s);
    expect(back.history).toEqual(h);
    expect(splitBackup(JSON.stringify(s)).history).toEqual([]);
  });
});

describe("rollover tidies finished one-offs", () => {
  const done = (id: string, n: number) => oneOff({ id, completedDay: ago(n), completedAt: `${ago(n)}T10:00:00.000Z` });
  it("keeps a week, then deletes", () => {
    const s = makeState(new Date(2026, 11, 17, 12), [done("old", 8), done("recent", 6), oneOff({ id: "open" }), makeTask({ id: "rep" })]);
    applyRollover(s, NOW);
    expect(s.tasks.map((t) => t.id)).toEqual(["recent", "open", "rep"]);
  });
  it("keep Off deletes yesterday's", () => {
    const s = makeState(new Date(2026, 11, 17, 12), [done("y", 1), oneOff({ id: "open" })]);
    s.settings.keepFinishedDays = 0;
    applyRollover(s, NOW);
    expect(s.tasks.map((t) => t.id)).toEqual(["open"]);
  });
});
