import { describe, expect, it } from "vitest";
import { mergeDrained } from "./islandSync";
import { completeTask } from "./actions";
import { makeState, oneOff } from "./testUtils";

const NOON = new Date(2026, 11, 16, 12, 0);
const base = () => makeState(NOON, [oneOff({ id: "a", date: "2026-12-16" }), oneOff({ id: "b", date: "2026-12-16" })]);

describe("mergeDrained", () => {
  it("returns null when nothing came back", () => {
    expect(mergeDrained(base(), NOON, { actions: [], state: null })).toBeNull();
  });
  it("adopts the island's state", () => {
    const island = completeTask(base(), NOON, "a").state;
    const r = mergeDrained(base(), NOON, { actions: [], state: island })!;
    expect(r.tasks.find((t) => t.id === "a")!.completedAt).not.toBeNull();
  });
  it("applies queued actions on top of the island's state", () => {
    const island = completeTask(base(), NOON, "a").state;
    const r = mergeDrained(base(), NOON, { actions: [{ type: "done", taskId: "b", day: "2026-12-16", title: "", atMillis: NOON.getTime() }], state: island })!;
    expect(r.tasks.filter((t) => t.completedAt).map((t) => t.id).sort()).toEqual(["a", "b"]);
  });
  it("keeps the app's state if the island's is unreadable", () => {
    const r = mergeDrained(base(), NOON, { actions: [{ type: "done", taskId: "b", day: "2026-12-16", title: "", atMillis: NOON.getTime() }], state: { junk: true } })!;
    expect(r.tasks.map((t) => [t.id, !!t.completedAt])).toEqual([["a", false], ["b", true]]);
  });
  it("takes the island's copy whole (it started from the app's latest)", () => {
    const cur = base();
    cur.settings.theme = "dark";
    const island = base();
    island.settings.theme = "light";
    expect(mergeDrained(cur, NOON, { actions: [], state: island })!.settings.theme).toBe("light");
  });
});
