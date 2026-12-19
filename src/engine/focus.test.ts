import { describe, expect, it } from "vitest";
import { completeTask, deleteTask, upsertTask } from "./actions";
import { addFocus, pauseFocus, resumeFocus, startFocus, stopFocus } from "./focus";
import { makeState, makeTask } from "./testUtils";

const NOW = new Date(2026, 11, 16, 12, 0);
const MIN = 60_000;
const task = () => makeTask({ id: "a", title: "Write", date: "2026-12-16" });

describe("focus in the app", () => {
  it("start, pause, resume, add and stop", () => {
    const s = startFocus(makeState(NOW, [task()]), NOW.getTime(), "a");
    expect(s.focus).toMatchObject({ taskId: "a", minutes: 25, endsAt: NOW.getTime() + 25 * MIN });
    const p = pauseFocus(s, NOW.getTime() + 5 * MIN);
    expect(p.focus).toMatchObject({ endsAt: null, pausedLeft: 20 * MIN });
    expect(resumeFocus(p, NOW.getTime() + 9 * MIN).focus?.endsAt).toBe(NOW.getTime() + 29 * MIN);
    expect(addFocus(s, NOW.getTime(), 5).focus?.endsAt).toBe(NOW.getTime() + 30 * MIN);
    expect(stopFocus(s).focus).toBeNull();
  });

  it("finishing or deleting the task in the app ends its focus", () => {
    const s = startFocus(makeState(NOW, [task()]), NOW.getTime(), "a");
    expect(completeTask(s, NOW, "a").state.focus).toBeNull();
    expect(deleteTask(s, NOW, "a").state.focus).toBeNull();
  });

  it("editing a routine keeps or sets step minutes", () => {
    const t = makeTask({ id: "r", title: "Morning", date: null, repeat: { every: 1, unit: "day", weekdays: [] }, subtasks: [
      { id: "c1", title: "Water", done: false, minutes: 1 }, { id: "c2", title: "Stretch", done: false },
    ] });
    const base = { id: "r", title: "Morning", listId: null, date: "2026-12-16", time: null, repeat: t.repeat, subtasks: ["Water", "Stretch"] };
    const kept = upsertTask(makeState(NOW, [t]), NOW, base).state.tasks[0].subtasks;
    expect(kept.map((x) => x.minutes)).toEqual([1, undefined]);
    const set = upsertTask(makeState(NOW, [t]), NOW, { ...base, stepMinutes: [null, 5] }).state.tasks[0].subtasks;
    expect(set.map((x) => x.minutes)).toEqual([undefined, 5]);
  });
});
