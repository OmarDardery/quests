import { describe, expect, it } from "vitest";
import { buildSchedule } from "./notifications";
import { completeTask } from "./actions";
import { islandColors } from "./palettes";
import { makeState, makeTask, oneOff } from "./testUtils";

const NOON = new Date(2026, 11, 16, 12, 0);
const reminders = (s: ReturnType<typeof makeState>) => buildSchedule(s, NOON).notices.filter((n) => n.kind === "reminder");

describe("agenda", () => {
  it("covers 7 cycle days from the reset hour, with list colours and done flags", () => {
    const s = makeState(NOON, [makeTask({ id: "a", title: "Dishes", listId: "l" }), oneOff({ id: "b", date: "2026-12-17" })]);
    s.lists = [{ id: "l", name: "Chores", color: "orange", icon: "home", createdAt: "" }];
    const done = completeTask(s, NOON, "a").state;
    const { agenda } = buildSchedule(done, NOON);
    expect(agenda).toHaveLength(7);
    expect(agenda[0]).toMatchObject({ day: "2026-12-16", startMillis: new Date(2026, 11, 16, 4).getTime(), endMillis: new Date(2026, 11, 17, 4).getTime() });
    expect(agenda[0].items).toEqual([{ id: "a", title: "Dishes", color: "#C8651B", listName: "Chores", time: null, done: true }]);
    expect(agenda[1].items.map((i) => [i.id, i.done])).toEqual([["a", false], ["b", false]]);
  });
  it("orders timed tasks first", () => {
    const s = makeState(NOON, [makeTask({ id: "a" }), makeTask({ id: "b", time: "09:00" })]);
    expect(buildSchedule(s, NOON).agenda[0].items.map((i) => i.id)).toEqual(["b", "a"]);
  });
});

describe("reminders", () => {
  it("reminds about an undone task at its time, with its list", () => {
    const s = makeState(NOON, [makeTask({ id: "a", title: "Dishes", time: "18:00" })]);
    const r = reminders(s).find((x) => x.id === "a@2026-12-16")!;
    expect(r).toMatchObject({ taskId: "a", day: "2026-12-16", atMillis: new Date(2026, 11, 16, 18).getTime(), title: "Dishes" });
  });
  it("skips done tasks, past times and disabled reminders", () => {
    const s = completeTask(makeState(NOON, [makeTask({ id: "a", time: "18:00" })]), NOON, "a").state;
    expect(reminders(s).map((r) => r.id)).toEqual(["a@2026-12-17", "a@2026-12-18"]);
    const early = makeState(NOON, [makeTask({ id: "a", time: "08:00" })]);
    expect(reminders(early).map((r) => r.id)).not.toContain("a@2026-12-16");
    early.settings.remindersEnabled = false;
    expect(reminders(early)).toHaveLength(0);
  });
  it("puts a time before the reset hour on the next calendar day", () => {
    const s = makeState(NOON, [makeTask({ id: "a", time: "01:30" })]);
    expect(reminders(s)[0].atMillis).toBe(new Date(2026, 11, 17, 1, 30).getTime());
  });
});

describe("end-of-day warning", () => {
  it("warns hours before reset on days with open tasks only", () => {
    const s = makeState(NOON, [oneOff({ id: "b", date: "2026-12-16" })]);
    s.profile.streakDays = 4;
    const eod = buildSchedule(s, NOON).notices.filter((n) => n.kind === "eod");
    expect(eod).toHaveLength(1);
    expect(eod[0]).toMatchObject({ day: "2026-12-16", atMillis: new Date(2026, 11, 17, 1).getTime(), body: "1 task left · 4-day streak" });
  });
  it("uses plain words", () => {
    const s = makeState(NOON, [makeTask({ time: "18:00" })]);
    const text = JSON.stringify(buildSchedule(s, NOON));
    expect(text).not.toMatch(/mission|crate|gem|contract|xp/i);
  });
});

describe("floating island", () => {
  it("passes the island setting to the native side", () => {
    const s = makeState(NOON);
    expect(buildSchedule(s, NOON).islandEnabled).toBe(true);
    const off = { ...s, settings: { ...s.settings, islandEnabled: false } };
    expect(buildSchedule(off, NOON).islandEnabled).toBe(false);
  });
  it("passes the island's alert, auto-hide and style choices", () => {
    const s = makeState(NOON);
    expect(buildSchedule(s, NOON).island).toMatchObject({ alerts: true, hideFullscreen: true, hideWhenDone: false, style: "pill" });
    s.settings.islandAlerts = false;
    s.settings.islandHideWhenDone = true;
    s.settings.islandStyle = "bubble";
    expect(buildSchedule(s, NOON).island).toMatchObject({ alerts: false, hideFullscreen: true, hideWhenDone: true, style: "bubble" });
  });
});

describe("morning brief and evening check", () => {
  const of = (s: ReturnType<typeof makeState>, kind: string) => buildSchedule(s, NOON).notices.filter((n) => n.kind === kind);
  it("schedules a brief each morning, from tomorrow when this morning has passed", () => {
    const briefs = of(makeState(NOON), "brief");
    expect(briefs[0]).toMatchObject({ id: "brief@2026-12-17", day: "2026-12-17", atMillis: new Date(2026, 11, 17, 8, 0).getTime(), taskId: "" });
    expect(briefs).toHaveLength(6);
  });
  it("schedules an evening check each day, starting today", () => {
    const checks = of(makeState(NOON), "check");
    expect(checks[0]).toMatchObject({ id: "check@2026-12-16", atMillis: new Date(2026, 11, 16, 21, 0).getTime() });
    expect(checks).toHaveLength(7);
  });
  it("follows the chosen times and switches", () => {
    const s = makeState(NOON);
    s.settings.briefTime = "06:30";
    s.settings.checkEnabled = false;
    expect(of(s, "brief")[0].atMillis).toBe(new Date(2026, 11, 17, 6, 30).getTime());
    expect(of(s, "check")).toHaveLength(0);
    s.settings.briefEnabled = false;
    expect(of(s, "brief")).toHaveLength(0);
  });
});

describe("island colours", () => {
  it("schedule carries island colours", () => {
    const s = makeState(NOON);
    s.settings.palette = "sage";
    expect(buildSchedule(s, NOON).island.colors).toEqual(islandColors("sage"));
  });
});
