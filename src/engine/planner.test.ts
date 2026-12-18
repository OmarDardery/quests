import { describe, expect, it } from "vitest";
import { clockOf, disruptionLabel, phaseAt, planFor, sleepConflict, sleepWindowAt } from "./planner";
import { updateSettings } from "./actions";
import { makeState } from "./testUtils";
import { Disruption } from "../types/quests";

const NOON = new Date(2026, 11, 16, 12, 0); // Wednesday
const at = (y: number, mo: number, d: number, h: number, mi = 0) => new Date(y, mo, d, h, mi).getTime();

function planner() {
  const s = makeState(NOON);
  s.settings.planner.enabled = true;
  return s;
}

const dis = (over: Partial<Disruption>): Disruption => ({ day: "2026-12-16", kind: "off", at: null, lateBy: 0, moveAlarm: false, untimed: [], ...over });

describe("day plan", () => {
  it("weekday plan", () => {
    const p = planFor(planner(), "2026-12-16");
    expect(clockOf(p.wakeAt)).toBe("07:00");
    expect(clockOf(p.bedAt)).toBe("23:00");
    expect(clockOf(p.windDownAt)).toBe("22:30");
    expect(new Date(p.bedAt).getDate()).toBe(16);
  });

  it("weekend plan", () => {
    const p = planFor(planner(), "2026-12-19");
    expect(clockOf(p.wakeAt)).toBe("09:00");
    expect(p.bedAt).toBe(at(2026, 11, 20, 0));
  });

  it("friday night uses the weekend bed time", () => {
    expect(planFor(planner(), "2026-12-18").bedAt).toBe(at(2026, 11, 19, 0));
    expect(planFor(planner(), "2026-12-20").bedAt).toBe(at(2026, 11, 20, 23));
  });

  it("bed after midnight", () => {
    const s = planner();
    s.settings.planner.bed = "00:30";
    expect(planFor(s, "2026-12-16").bedAt).toBe(at(2026, 11, 17, 0, 30));
  });

  it("slept in moves wake", () => {
    const s = planner();
    s.disruptions = [dis({ kind: "slept-in", at: "10:15" })];
    expect(clockOf(planFor(s, "2026-12-16").wakeAt)).toBe("10:15");
  });

  it("late night moves bed and wind-down, and tomorrow's alarm when asked", () => {
    const s = planner();
    s.disruptions = [dis({ kind: "late-night", lateBy: 2, moveAlarm: true })];
    const p = planFor(s, "2026-12-16");
    expect(p.bedAt).toBe(at(2026, 11, 17, 1));
    expect(clockOf(p.windDownAt)).toBe("00:30");
    expect(clockOf(planFor(s, "2026-12-17").wakeAt)).toBe("09:00");
    s.disruptions[0].moveAlarm = false;
    expect(clockOf(planFor(s, "2026-12-17").wakeAt)).toBe("07:00");
  });
});

describe("sleep", () => {
  it("finds the sleep window", () => {
    const s = planner();
    const w = { from: at(2026, 11, 16, 23), to: at(2026, 11, 17, 7) };
    expect(sleepWindowAt(s, at(2026, 11, 16, 23, 30))).toEqual(w);
    expect(sleepWindowAt(s, at(2026, 11, 17, 6))).toEqual(w);
    expect(sleepWindowAt(s, at(2026, 11, 16, 12))).toBeNull();
  });

  it("conflicts with sleep", () => {
    const s = planner();
    const night = { from: "23:00", to: "07:00", suggest: { date: "2026-12-17", time: "07:30" } };
    expect(sleepConflict(s, "2026-12-16", "23:30")).toEqual(night);
    expect(sleepConflict(s, "2026-12-16", "01:00")).toEqual(night);
    expect(sleepConflict(s, "2026-12-17", "06:30")).toEqual(night);
    expect(sleepConflict(s, "2026-12-16", "12:00")).toBeNull();
  });

  it("no conflict with the planner off", () => {
    const s = makeState(NOON);
    expect(sleepConflict(s, "2026-12-16", "23:30")).toBeNull();
    expect(sleepWindowAt(s, at(2026, 11, 16, 23, 30))).toBeNull();
  });
});

describe("phase", () => {
  const withRoutines = () => {
    const s = planner();
    return updateSettings(s, NOON, s.settings, null).state;
  };
  it("morning routine after waking", () => {
    const p = phaseAt(withRoutines(), at(2026, 11, 16, 7, 30));
    expect(p).toMatchObject({ kind: "routine", label: "Morning routine · 1 of 4", stepTitle: "Water", done: 0, total: 4, untilMs: at(2026, 11, 16, 9) });
  });
  it("evening routine at wind-down", () => {
    expect(phaseAt(withRoutines(), at(2026, 11, 16, 22, 45))).toMatchObject({ kind: "routine", label: "Evening routine · 1 of 4" });
  });
  it("wind down without an evening routine", () => {
    const s = planner();
    expect(phaseAt(s, at(2026, 11, 16, 22, 45))).toMatchObject({ kind: "winddown", label: "Wind down · bed in 15 min", untilMs: at(2026, 11, 16, 23) });
  });
  it("sleep", () => {
    expect(phaseAt(planner(), at(2026, 11, 17, 2))).toMatchObject({ kind: "sleep", label: "Sleeping · alarm 07:00", untilMs: at(2026, 11, 17, 7) });
  });
  it("day", () => {
    expect(phaseAt(planner(), at(2026, 11, 16, 12))).toMatchObject({ kind: "day", untilMs: at(2026, 11, 16, 22, 30) });
    expect(phaseAt(makeState(NOON), at(2026, 11, 17, 2)).kind).toBe("day");
  });
});

describe("disruption labels", () => {
  it("disruption labels", () => {
    expect(disruptionLabel(dis({ kind: "off" }))).toBe("Off day · repeats paused, streak safe");
    expect(disruptionLabel(dis({ kind: "slept-in", at: "10:15" }))).toBe("Slept in · up at 10:15, morning routine skipped");
    expect(disruptionLabel(dis({ kind: "late-night", lateBy: 2, moveAlarm: true }))).toBe("Late night · bed 2 h later, alarm moved too");
    expect(disruptionLabel(dis({ kind: "out", at: "18:00" }))).toBe("Out all day · repeats paused, quiet until 18:00");
  });
});
