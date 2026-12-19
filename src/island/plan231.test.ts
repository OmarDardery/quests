import { describe, expect, it } from "vitest";
import { act, view } from "./engine";
import { makeState, oneOff } from "../engine/testUtils";

const at = (h: number, mi = 0, d = 16) => new Date(2026, 11, d, h, mi).getTime();
const NOON = at(12);

describe("2.3.1 plan tomorrow in the panel", () => {
  const s = () =>
    makeState(new Date(NOON), [
      oneOff({ id: "a", title: "Dishes", date: "2026-12-16" }),
      oneOff({ id: "b", title: "Dentist", date: "2026-12-17", time: "10:00" }),
      oneOff({ id: "c", title: "Old", date: "2026-12-14" }),
    ]);

  it("the view carries tomorrow's plan", () => {
    const p = view(s(), NOON).plan;
    expect(p.tomorrow).toBe("2026-12-17");
    expect(p.label).toBe("Thursday, Dec 17");
    expect(p.planned.map((t) => t.id)).toEqual(["b"]);
    expect(p.leftover.map((t) => t.id).sort()).toEqual(["a", "c"]);
    expect(p.haunting).toEqual([]);
  });

  it("the plan card shows from the evening check time", () => {
    const st = s();
    st.settings.checkEnabled = true;
    st.settings.checkTime = "21:00";
    expect(view(st, at(20, 59)).plan.due).toBe(false);
    expect(view(st, at(21)).plan.due).toBe(true);
    st.settings.checkEnabled = false;
    expect(view(st, at(21)).plan.due).toBe(true);
    expect(view(st, at(19)).plan.due).toBe(false);
  });

  it("later drops the date and the time", () => {
    const t = act(s(), NOON, { type: "later", id: "b" }).state.tasks.find((x) => x.id === "b")!;
    expect(t.date).toBeNull();
    expect(t.time).toBeNull();
  });

  it("setTime sets or clears a task's time", () => {
    const r = act(s(), NOON, { type: "setTime", id: "a", time: "18:30" });
    expect(r.state.tasks.find((x) => x.id === "a")!.time).toBe("18:30");
    expect(r.message).toBe("18:30");
    expect(act(r.state, NOON, { type: "setTime", id: "a", time: null }).state.tasks.find((x) => x.id === "a")!.time).toBeNull();
  });

  it("add can default to tomorrow", () => {
    const r = act(s(), NOON, { type: "add", text: "Gym 7am", date: "2026-12-17" });
    const t = r.state.tasks.find((x) => x.title === "Gym")!;
    expect(t).toMatchObject({ date: "2026-12-17", time: "07:00" });
    expect(act(s(), NOON, { type: "add", text: "Gym friday", date: "2026-12-17" }).state.tasks.find((x) => x.title === "Gym")!.date).toBe("2026-12-18");
  });
});

describe("2.3.1 planned for the night", () => {
  const evening = () => {
    const st = makeState(new Date(NOON), [oneOff({ id: "a", title: "Dishes", date: "2026-12-16" })]);
    st.settings.checkEnabled = true;
    st.settings.checkTime = "21:00";
    return st;
  };

  it("the Plan tomorrow Live Update goes once planned, and comes back the next evening", () => {
    const st = evening();
    expect(view(st, at(21, 30)).live.kind).toBe("plan");
    const done = act(st, at(21, 30), { type: "planned" }).state;
    expect(done.plannedOn).toBe("2026-12-16");
    expect(view(done, at(21, 40)).live.kind).not.toBe("plan");
    expect(view(done, at(21, 40)).plan.due).toBe(false);
    expect(view(done, at(21, 30, 17)).live.kind).toBe("plan");
  });

  it("planning early skips tonight's check notification", () => {
    const st = evening();
    const ids = (s: typeof st) => act(s, at(18), { type: "refresh" }).schedule.notices.map((n) => n.id);
    expect(ids(st)).toContain("check@2026-12-16");
    expect(ids(act(st, at(18), { type: "planned" }).state)).not.toContain("check@2026-12-16");
  });

  it("move all counts as planned", () => {
    expect(act(evening(), at(21, 30), { type: "postpone" }).state.plannedOn).toBe("2026-12-16");
  });
});
