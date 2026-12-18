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

describe("day planner schedule", () => {
  const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();
  const planned = (tasks: Parameters<typeof makeState>[1] = []) => {
    const s = makeState(NOON, tasks);
    s.settings.planner.enabled = true;
    return s;
  };
  it("alarms for the next 7 wakes", () => {
    const a = buildSchedule(planned(), NOON).alarms;
    expect(a).toHaveLength(7);
    expect(a[0]).toEqual({ id: "wake@2026-12-17", day: "2026-12-17", atMillis: at(17, 7), label: "07:00" });
    expect(a.find((x) => x.day === "2026-12-19")!.atMillis).toBe(at(19, 9));
  });
  it("alarm carries its settings", () => {
    const s = planned();
    const sch = buildSchedule(s, NOON);
    expect(sch.planner).toEqual({ enabled: true, alarm: s.settings.planner.alarm, sleepIsland: "moon" });
    expect(sch.alarms.every((x) => x.id === `wake@${x.day}`)).toBe(true);
  });
  it("no alarms when the planner or the alarm is off", () => {
    expect(buildSchedule(makeState(NOON), NOON).alarms).toEqual([]);
    const s = planned();
    s.settings.planner.alarm.enabled = false;
    expect(buildSchedule(s, NOON).alarms).toEqual([]);
  });
  it("reminder during sleep moves to wake", () => {
    const sch = buildSchedule(planned([makeTask({ id: "a", title: "Pills", time: "23:30" })]), NOON);
    const r = sch.notices.find((n) => n.id === "a@2026-12-16")!;
    expect(r.atMillis).toBe(at(17, 7));
    expect(r.body.startsWith("From last night · ")).toBe(true);
  });
  it("quiet at night off keeps the time", () => {
    const s = planned([makeTask({ id: "a", time: "23:30" })]);
    s.settings.planner.quietAtNight = false;
    expect(buildSchedule(s, NOON).notices.find((n) => n.id === "a@2026-12-16")!.atMillis).toBe(at(16, 23, 30));
  });
  it("eod during sleep is dropped", () => {
    const s = planned([makeTask({ id: "a" })]);
    s.settings.eodWarningHours = 1; // 03:00, asleep
    expect(buildSchedule(s, NOON).notices.some((n) => n.kind === "eod")).toBe(false);
  });
  it("wind-down notice", () => {
    const n = buildSchedule(planned(), NOON).notices.find((x) => x.id === "winddown@2026-12-16")!;
    expect(n).toMatchObject({ kind: "winddown", atMillis: at(16, 22, 30), title: "Wind down", body: "Bed at 23:00" });
  });
  it("out all day quiets reminders until the chosen time", () => {
    const s = planned([oneOff({ id: "a", date: "2026-12-16", time: "14:00" }), oneOff({ id: "b", date: "2026-12-16", time: "19:00" })]);
    s.disruptions = [{ day: "2026-12-16", kind: "out", at: "18:00", lateBy: 0, moveAlarm: false, untimed: [] }];
    const n = buildSchedule(s, NOON).notices;
    expect(n.find((x) => x.id === "a@2026-12-16")!.atMillis).toBe(at(16, 18));
    expect(n.find((x) => x.id === "b@2026-12-16")!.atMillis).toBe(at(16, 19));
  });
});
