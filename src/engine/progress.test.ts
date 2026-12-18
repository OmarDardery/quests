import { describe, expect, it } from "vitest";
import { dailyProgress, overdue, poolFor, undated } from "./progress";
import { makeState, makeTask, oneOff } from "./testUtils";

const NOW = new Date(2026, 11, 18, 12, 0);

describe("today's progress", () => {
  it("counts repeating occurrences and one-offs due today, equally", () => {
    const s = makeState(NOW, [
      makeTask({ id: "a", completedDay: "2026-12-18", completedAt: NOW.toISOString() }),
      makeTask({ id: "b" }),
      oneOff({ id: "c", date: "2026-12-18" }),
      oneOff({ id: "d", date: "2026-12-19" }),
    ]);
    expect(dailyProgress(s, NOW)).toMatchObject({ done: 1, total: 3, percent: 33, remaining: 2, restDay: false });
  });
  it("is a rest day when nothing is due", () => {
    expect(dailyProgress(makeState(NOW, [oneOff()]), NOW).restDay).toBe(true);
  });
  it("leaves out one-offs finished before their day", () => {
    const s = makeState(NOW, [oneOff({ date: "2026-12-20", completedAt: NOW.toISOString(), completedDay: "2026-12-18" })]);
    expect(poolFor(s, "2026-12-20")).toHaveLength(0);
  });
  it("a repeating task done today is open again tomorrow", () => {
    const s = makeState(NOW, [makeTask({ completedDay: "2026-12-18", completedAt: NOW.toISOString() })]);
    expect(poolFor(s, "2026-12-19")).toHaveLength(1);
  });
  it("lists overdue and undated one-offs", () => {
    const s = makeState(NOW, [oneOff({ id: "o", date: "2026-12-10" }), oneOff({ id: "u" }), makeTask({ id: "r" })]);
    expect(overdue(s, NOW).map((t) => t.id)).toEqual(["o"]);
    expect(undated(s).map((t) => t.id)).toEqual(["u"]);
    expect(dailyProgress(s, NOW).total).toBe(1);
  });
});
