import { describe, expect, it } from "vitest";
import { angleOf, arcWindow, dialFor, fullWindow, hourTicks } from "./dial";
import { setSleepTime, updateSettings } from "./actions";
import { makeState, makeTask, oneOff } from "./testUtils";
import { LIST_COLORS, NO_LIST_COLOR } from "./seed";
import { clockOf } from "./planner";
import { AppState } from "../types/quests";

const at = (y: number, mo: number, d: number, h: number, mi = 0) => new Date(y, mo, d, h, mi).getTime();
const NOON = at(2026, 11, 16, 12); // Wednesday

function withTasks(now: number) {
  const s = makeState(new Date(now), [
    oneOff({ id: "gym", title: "Gym", date: "2026-12-16", time: "13:00" }),
    oneOff({ id: "call", title: "Call", date: "2026-12-16", time: "11:00", completedAt: "2026-12-16T19:00:00.000Z", completedDay: "2026-12-16" }),
    oneOff({ id: "late", title: "Late", date: "2026-12-16", time: "20:00" }),
    oneOff({ id: "loose", title: "Loose", date: "2026-12-16" }),
  ]);
  s.lists = [{ ...s.lists[0], id: "l1", color: "blue" } as AppState["lists"][number]];
  s.tasks[0].listId = "l1";
  return s;
}

const plannerOn = (s: AppState) => {
  s.settings.planner.enabled = true;
  return s;
};

describe("dial marks", () => {
  it("arc window is now -2 h to now +4 h", () => {
    expect(arcWindow(NOON)).toEqual({ from: NOON - 2 * 3600_000, to: NOON + 4 * 3600_000 });
  });

  it("full window is the clock day containing now", () => {
    expect(fullWindow(NOON)).toEqual({ from: at(2026, 11, 16, 0), to: at(2026, 11, 17, 0) });
  });

  it("marks timed tasks in the window with list colour, done and next", () => {
    const s = withTasks(NOON);
    const { from, to } = arcWindow(NOON);
    const d = dialFor(s, NOON, from, to);
    expect(d.marks.map((m) => m.id)).toEqual(["call", "gym"]);
    const [call, gym] = d.marks;
    expect(call).toMatchObject({ title: "Call", at: at(2026, 11, 16, 11), done: true, next: false, color: NO_LIST_COLOR });
    expect(gym).toMatchObject({ done: false, next: true, color: LIST_COLORS.blue, lane: 0 });
    expect(d.untimed).toBe(1);
    expect(d.now).toBe(NOON);
  });

  it("arc window across midnight", () => {
    const now = at(2026, 11, 16, 23, 30);
    const s = makeState(new Date(now), [
      oneOff({ id: "tonight", date: "2026-12-16", time: "01:00" }), // before reset: the night after the 16th
      makeTask({ id: "daily", time: "02:30" }),
    ]);
    const { from, to } = arcWindow(now);
    const d = dialFor(s, now, from, to);
    expect(d.marks.map((m) => [m.id, m.at])).toEqual([
      ["tonight", at(2026, 11, 17, 1)],
      ["daily", at(2026, 11, 17, 2, 30)],
    ]);
  });

  it("same-time marks get lanes", () => {
    const s = makeState(new Date(NOON), [
      oneOff({ id: "a", date: "2026-12-16", time: "14:00" }),
      oneOff({ id: "b", date: "2026-12-16", time: "14:00" }),
      oneOff({ id: "c", date: "2026-12-16", time: "14:10" }),
      oneOff({ id: "d", date: "2026-12-16", time: "15:00" }),
    ]);
    const d = dialFor(s, NOON, ...Object.values(arcWindow(NOON)) as [number, number]);
    expect(d.marks.map((m) => m.lane)).toEqual([0, 1, 2, 0]);
  });
});

describe("dial segments", () => {
  it("planner off draws tasks only", () => {
    const s = withTasks(NOON);
    const { from, to } = fullWindow(NOON);
    const d = dialFor(s, NOON, from, to);
    expect(d.segments).toEqual([]);
    expect(d.wake).toBeNull();
    expect(d.bed).toBeNull();
    expect(d.marks.length).toBe(3);
  });

  it("sleep, wind-down and routines on the full dial", () => {
    const s0 = plannerOn(withTasks(NOON));
    const s = updateSettings(s0, new Date(NOON), s0.settings, null).state; // adds both routines
    const { from, to } = fullWindow(NOON);
    const d = dialFor(s, NOON, from, to);
    const span = (k: string) => d.segments.filter((x) => x.kind === k).map((x) => [clockOf(x.from), clockOf(x.to)]);
    expect(span("sleep")).toEqual([["00:00", "07:00"], ["23:00", "00:00"]]);
    expect(span("winddown")).toEqual([["22:30", "23:00"]]);
    expect(span("morning")).toEqual([["07:00", "09:00"]]);
    expect(span("evening")).toEqual([["22:30", "23:00"]]);
    expect(d.segments.find((x) => x.kind === "morning")).toMatchObject({ done: 0, total: 4 });
    expect(d.wake).toBe("07:00");
    expect(d.bed).toBe("23:00");
  });

  it("sleep arc after midnight", () => {
    const s = plannerOn(withTasks(NOON));
    s.settings.planner.bed = "00:30";
    const { from, to } = fullWindow(NOON);
    const sleep = dialFor(s, NOON, from, to).segments.filter((x) => x.kind === "sleep");
    expect(sleep.map((x) => [clockOf(x.from), clockOf(x.to)])).toEqual([["00:30", "07:00"]]);
    expect(dialFor(s, NOON, from, to).bed).toBe("00:30");
  });
});

describe("setSleepTime", () => {
  it("setSleepTime picks weekday or weekend", () => {
    const wed = plannerOn(makeState(new Date(NOON)));
    let s = setSleepTime(wed, new Date(NOON), "wake", "06:52").state;
    expect(s.settings.planner.wake).toBe("06:45");
    s = setSleepTime(s, new Date(NOON), "bed", "23:08").state;
    expect(s.settings.planner.bed).toBe("23:15");
    expect(s.settings.planner.weekendWake).toBe("09:00");

    const friNoon = new Date(at(2026, 11, 18, 12));
    s = setSleepTime(plannerOn(makeState(friNoon)), friNoon, "bed", "01:00").state;
    expect(s.settings.planner.weekendBed).toBe("01:00"); // Friday night is a weekend night
    expect(s.settings.planner.bed).toBe("23:00");

    const satNoon = new Date(at(2026, 11, 19, 12));
    s = setSleepTime(plannerOn(makeState(satNoon)), satNoon, "wake", "10:00").state;
    expect(s.settings.planner.weekendWake).toBe("10:00");
  });
});

describe("hour ticks", () => {
  it("local whole hours inside the window", () => {
    const now = at(2026, 11, 16, 12, 20);
    const { from, to } = arcWindow(now);
    expect(hourTicks(from, to).map(clockOf)).toEqual(["11:00", "12:00", "13:00", "14:00", "15:00", "16:00"]);
  });
});

describe("dial fixes", () => {
  it("a task at wake time sits off the handle", () => {
    const s = plannerOn(makeState(new Date(NOON), [oneOff({ id: "w", title: "Pills", date: "2026-12-16", time: "07:00" }), oneOff({ id: "w2", title: "Water", date: "2026-12-16", time: "07:05" })]));
    const { from, to } = fullWindow(NOON);
    const m = dialFor(s, NOON, from, to).marks;
    expect(m.find((x) => x.id === "w")!.lane).toBeGreaterThanOrEqual(1);
    expect(new Set(m.map((x) => x.lane)).size).toBe(2);
  });
  it("full dial angles follow the clock on DST days", () => {
    for (const [mo, d] of [[2, 14], [10, 7]]) {
      const { from, to } = fullWindow(at(2027, mo, d, 12));
      expect(to - from).not.toBe(24 * 3_600_000);
      expect(angleOf(at(2027, mo, d, 18))).toBe(270);
      expect(angleOf(at(2027, mo, d, 6))).toBe(90);
    }
  });
});
