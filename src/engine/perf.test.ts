import { describe, expect, it } from "vitest";
import { view } from "../island/engine";
import { addDays } from "./dates";
import { historyDays } from "./history";
import { buildSchedule } from "./notifications";
import { applyRollover } from "./rollover";
import { makeState, makeTask, oneOff } from "./testUtils";
import { AppState, LogEntry } from "../types/quests";

const NOW = new Date(2026, 11, 16, 12, 0);
const DAY = "2026-12-16";

/** The heavy daily-driver case from the 2.0 spec. */
function heavy(): { state: AppState; history: LogEntry[] } {
  const tasks = [
    ...Array.from({ length: 20 }, (_, i) => oneOff({ id: `o${i}`, title: `Open task number ${i}`, date: addDays(DAY, i % 7), time: i % 2 ? `${String(8 + (i % 12)).padStart(2, "0")}:30` : null, noteIds: [`n${i}`] })),
    ...Array.from({ length: 10 }, (_, i) => makeTask({ id: `r${i}`, title: `Routine thing ${i}`, time: `${String(7 + i).padStart(2, "0")}:00`, subtasks: [{ id: `c${i}`, title: "step", done: false }] })),
    ...Array.from({ length: 60 }, (_, i) => {
      const d = addDays(DAY, -(i % 7));
      return oneOff({ id: `f${i}`, title: `Finished task ${i}`, date: d, completedAt: `${d}T10:00:00.000Z`, completedDay: d });
    }),
  ];
  const state = makeState(NOW, tasks);
  state.notes = Array.from({ length: 50 }, (_, i) => ({
    id: `n${i}`, title: `Note ${i}`, body: Array.from({ length: 40 }, (_, j) => `- [ ] item ${j} with a few words`).join("\n").slice(0, 1000), createdAt: "", updatedAt: "",
  }));
  state.log = Array.from({ length: 60 * 4 }, (_, i) => {
    const d = addDays(DAY, -Math.floor(i / 4));
    return { day: d, taskId: `x${i}`, title: `Logged ${i}`, listId: null, at: `${d}T1${i % 10}:00:00.000Z` };
  });
  const history = Array.from({ length: 2900 }, (_, i) => {
    const d = addDays(DAY, -60 - Math.floor(i / 8));
    return { day: d, taskId: `h${i}`, title: `Old ${i}`, listId: null, at: `${d}T09:00:00.000Z` };
  }).reverse();
  return { state, history };
}

const median = (f: () => void) => {
  const runs = Array.from({ length: 5 }, () => {
    const t = performance.now();
    f();
    return performance.now() - t;
  }).sort((a, b) => a - b);
  return runs[2];
};

describe("performance (heavy case)", () => {
  const { state, history } = heavy();
  it("saved state stays under 300 KB", () => {
    expect(JSON.stringify(state).length).toBeLessThan(300_000);
  });
  it("view, buildSchedule and applyRollover each under 50 ms", () => {
    expect(median(() => view(state, NOW.getTime()))).toBeLessThan(50);
    expect(median(() => buildSchedule(state, NOW))).toBeLessThan(50);
    expect(median(() => applyRollover(structuredClone({ ...state, lastDailyCycle: addDays(DAY, -3) }), NOW))).toBeLessThan(50);
  });
  it("History's first 30 days build under 20 ms", () => {
    expect(median(() => historyDays(history, state.log, DAY, 30))).toBeLessThan(20);
  });
});
