import { describe, expect, it } from "vitest";
import { completeTask, upsertTask } from "./actions";
import { hauntAge, haunting, hauntTier, pillOrder } from "./haunt";
import { buildSchedule } from "./notifications";
import { progressFor } from "./progress";
import { makeState, oneOff } from "./testUtils";
import { UpsertTaskPayload } from "../types/quests";

const NOON = new Date(2026, 11, 16, 12, 0);
const DAY = "2026-12-16";
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();
const payload = (over: Partial<UpsertTaskPayload> = {}): UpsertTaskPayload => ({
  id: null, title: "Fix the bike", listId: null, date: null, time: null, repeat: null, subtasks: [], ...over,
});
const haunted = (id: string, since: string, nudge: string | null = null) => oneOff({ id, title: id, haunt: { since, nudge } });

describe("haunt", () => {
  it("haunt on sets since to today; keeps since on later edits", () => {
    let s = upsertTask(makeState(NOON), NOON, payload({ haunt: { nudge: null } })).state;
    const t = s.tasks[0];
    expect(t.haunt).toEqual({ since: DAY, nudge: null });
    const later = new Date(2026, 11, 20, 12);
    s = upsertTask(s, later, payload({ id: t.id, title: "Fix the bike!", haunt: { nudge: "09:00" } })).state;
    expect(s.tasks[0].haunt).toEqual({ since: DAY, nudge: "09:00" });
    s = upsertTask(s, later, payload({ id: t.id, title: "Fix it" })).state;
    expect(s.tasks[0].haunt).toEqual({ since: DAY, nudge: "09:00" });
    s = upsertTask(s, later, payload({ id: t.id, title: "Fix it", haunt: null })).state;
    expect(s.tasks[0].haunt).toBeNull();
  });

  it("dating a task ends haunt", () => {
    const s0 = makeState(NOON, [haunted("h", "2026-12-01", "09:00")]);
    const s = upsertTask(s0, NOON, payload({ id: "h", title: "h", date: "2026-12-18" })).state;
    expect(s.tasks[0].haunt).toBeNull();
    expect(haunting(s)).toEqual([]);
    expect(buildSchedule(s, NOON).notices.filter((n) => n.id.includes("@haunt@"))).toEqual([]);
  });

  it("repeating tasks can't haunt", () => {
    const s = upsertTask(makeState(NOON), NOON, payload({ repeat: { every: 1, unit: "day", weekdays: [] }, haunt: { nudge: null } })).state;
    expect(s.tasks[0].haunt).toBeNull();
  });

  it("tiers", () => {
    expect([0, 2, 3, 6, 7, 30].map(hauntTier)).toEqual(["calm", "calm", "warm", "warm", "hot", "hot"]);
    expect(hauntAge(haunted("h", "2026-12-11"), DAY)).toBe(5);
  });

  it("haunting lists open undated haunting tasks, oldest first", () => {
    const s = makeState(NOON, [haunted("new", "2026-12-15"), haunted("old", "2026-12-01"), oneOff({ id: "plain" }), { ...haunted("done", "2026-12-01"), completedAt: "x", completedDay: DAY }]);
    expect(haunting(s).map((t) => t.id)).toEqual(["old", "new"]);
  });

  it("haunting tasks don't count in progress", () => {
    const s = makeState(NOON, [haunted("h", "2026-12-01"), oneOff({ id: "d", date: DAY })]);
    expect(progressFor(s, DAY).total).toBe(1);
  });

  it("pill order", () => {
    let s = makeState(NOON, [
      oneOff({ id: "C", date: DAY, time: "15:00" }),
      oneOff({ id: "D", date: DAY, createdAt: "2026-12-10T00:00:00.000Z" }),
      oneOff({ id: "E", date: "2026-12-14" }),
      haunted("F", "2026-12-12"),
      haunted("B", "2026-12-01"),
      oneOff({ id: "A", date: DAY, time: "12:30" }),
    ]);
    const order: string[] = [];
    for (let id = pillOrder(s, NOON.getTime())[0]?.id; id; id = pillOrder(s, NOON.getTime())[0]?.id) {
      order.push(id);
      s = completeTask(s, NOON, id).state;
    }
    expect(order).toEqual(["A", "B", "C", "D", "E", "F"]);
  });

  it("nudge", () => {
    const s = makeState(NOON, [haunted("h", "2026-12-08", "13:00")]);
    const nudges = buildSchedule(s, NOON).notices.filter((n) => n.id.startsWith("h@haunt@"));
    expect(nudges.map((n) => [n.id, n.kind, n.atMillis, n.body])).toEqual([
      ["h@haunt@2026-12-16", "reminder", at(16, 13), "Haunting · 8 days"],
      ["h@haunt@2026-12-17", "reminder", at(17, 13), "Haunting · 9 days"],
      ["h@haunt@2026-12-18", "reminder", at(18, 13), "Haunting · 10 days"],
    ]);
  });

  it("nudges start on the day it turns 7", () => {
    const s = makeState(NOON, [haunted("h", "2026-12-11", "13:00")]);
    expect(buildSchedule(s, NOON).notices.filter((n) => n.id.startsWith("h@haunt@")).map((n) => n.day)).toEqual(["2026-12-18"]);
  });

  it("quiet nights move a nudge in sleep to wake", () => {
    const s = makeState(NOON, [haunted("h", "2026-12-01", "23:30")]);
    s.settings.planner.enabled = true;
    const n = buildSchedule(s, NOON).notices.find((x) => x.id === "h@haunt@2026-12-16")!;
    expect(n.atMillis).toBe(at(17, 7));
  });

  it("no nudge without a nudge time or with reminders off", () => {
    expect(buildSchedule(makeState(NOON, [haunted("h", "2026-12-01")]), NOON).notices.some((n) => n.id.includes("@haunt@"))).toBe(false);
    const s = makeState(NOON, [haunted("h", "2026-12-01", "13:00")]);
    s.settings.remindersEnabled = false;
    expect(buildSchedule(s, NOON).notices.some((n) => n.id.includes("@haunt@"))).toBe(false);
  });
});

