import { describe, expect, it } from "vitest";
import { act, call, parse, view } from "./engine";
import { makeState, makeTask, oneOff } from "../engine/testUtils";

const NOON = new Date(2026, 11, 16, 12, 0).getTime();

function demo() {
  const s = makeState(new Date(NOON), [
    makeTask({ id: "a", title: "Dishes", listId: "l", time: "18:00", subtasks: [{ id: "c1", title: "Rinse", done: false }] }),
    oneOff({ id: "b", title: "Call mum", date: "2026-12-16", time: "09:00" }),
    oneOff({ id: "o", title: "Old bill", date: "2026-12-10" }),
    oneOff({ id: "later", title: "Tomorrow thing", date: "2026-12-17" }),
  ]);
  s.lists = [{ id: "l", name: "Chores", color: "orange", icon: "home", createdAt: "" }];
  return s;
}

describe("view", () => {
  it("splits today into overdue, open and done with list details", () => {
    const v = view(demo(), NOON);
    expect(v.day).toBe("2026-12-16");
    expect(v.overdue.map((t) => t.id)).toEqual(["o"]);
    expect(v.open.map((t) => t.id)).toEqual(["b", "a"]);
    expect(v.done).toEqual([]);
    expect(v.progress).toEqual({ done: 0, total: 2, percent: 0 });
    expect(v.current).toBe("b");
    const a = v.open[1];
    expect(a).toMatchObject({ listName: "Chores", color: "#C8651B", time: "18:00", repeatLabel: "Daily", subtasks: [{ id: "c1", title: "Rinse", done: false }] });
    expect(v.lists.map((l) => l.name)).toEqual(["Chores"]);
  });
  it("labels the date in plain words", () => {
    expect(view(demo(), NOON).dateLabel).toBe("Wednesday, Dec 16");
  });
});

describe("view: browsing", () => {
  it("lists each of the next 7 days after today", () => {
    const v = view(demo(), NOON);
    expect(v.upcoming.map((d) => d.day)).toEqual(["2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23"]);
    expect(v.upcoming[0]).toMatchObject({ label: "Tomorrow" });
    expect(v.upcoming[0].tasks.map((t) => t.id)).toEqual(["a", "later"]);
    expect(v.upcoming[2].label).toBe("Saturday, Dec 19");
  });
  it("collects open tasks with no date", () => {
    const s = demo();
    s.tasks.push(oneOff({ id: "u", title: "Someday thing", date: null }));
    expect(view(s, NOON).undated.map((t) => t.id)).toEqual(["u"]);
  });
  it("includes every task for lists and search, finished one-offs marked done", () => {
    const s = act(demo(), NOON, { type: "complete", id: "o" }).state;
    const all = view(s, NOON).all;
    expect(all.map((t) => t.id).sort()).toEqual(["a", "b", "later", "o"]);
    expect(all.find((t) => t.id === "o")!.done).toBe(true);
  });
  it("counts open tasks per list", () => {
    expect(view(demo(), NOON).lists).toEqual([{ id: "l", name: "Chores", color: "#C8651B", count: 1 }]);
  });
  it("gives timed tasks the instant they are due, for the countdown", () => {
    const v = view(demo(), NOON);
    expect(v.open.find((t) => t.id === "b")!.dueAt).toBe(new Date(2026, 11, 16, 9, 0).getTime());
    expect(v.upcoming[0].tasks.find((t) => t.id === "a")!.dueAt).toBe(new Date(2026, 11, 17, 18, 0).getTime());
    expect(v.overdue[0].dueAt).toBeNull();
  });
  it("carries the island settings", () => {
    expect(view(demo(), NOON).settings).toMatchObject({ alerts: true, hideFullscreen: true, hideWhenDone: false, style: "pill" });
  });
  it("view carries island colours", () => {
    expect(view(demo(), NOON).settings.colors.panel).toBe("#112940");
  });
});

describe("act", () => {
  it("completes a task and returns the new schedule", () => {
    const r = act(demo(), NOON, { type: "complete", id: "b" });
    expect(r.error).toBeUndefined();
    expect(r.state.tasks.find((t) => t.id === "b")!.completedAt).not.toBeNull();
    expect(r.schedule.agenda[0].items.find((i) => i.id === "b")!.done).toBe(true);
    expect(r.message).toBe("Done");
  });
  it("undoes a completion", () => {
    const done = act(demo(), NOON, { type: "complete", id: "a" }).state;
    const r = act(done, NOON, { type: "uncomplete", id: "a" });
    expect(r.state.tasks.find((t) => t.id === "a")!.completedDay).toBeNull();
  });
  it("toggles a subtask", () => {
    const r = act(demo(), NOON, { type: "subtask", id: "a", itemId: "c1" });
    expect(r.state.tasks.find((t) => t.id === "a")!.subtasks[0].done).toBe(true);
  });
  it("adds a task using the quick-add grammar", () => {
    const r = act(demo(), NOON, { type: "add", text: "Buy milk tomorrow 5pm #chores" });
    const t = r.state.tasks.find((x) => x.title === "Buy milk")!;
    expect(t).toMatchObject({ date: "2026-12-17", time: "17:00", listId: "l" });
    expect(r.message).toBe("Added");
  });
  it("defaults a quick add with no date to today", () => {
    const r = act(demo(), NOON, { type: "add", text: "Water plants" });
    expect(r.state.tasks.find((x) => x.title === "Water plants")!.date).toBe("2026-12-16");
  });
  it("updates a task from the editor", () => {
    const r = act(demo(), NOON, {
      type: "update",
      task: { id: "b", title: "Call dad", listId: "l", date: "2026-12-18", time: null, repeat: null, subtasks: ["Find number"] },
    });
    expect(r.state.tasks.find((t) => t.id === "b")).toMatchObject({ title: "Call dad", date: "2026-12-18", listId: "l" });
    expect(r.message).toBe("Saved");
  });
  it("deletes a task", () => {
    expect(act(demo(), NOON, { type: "delete", id: "o" }).state.tasks.some((t) => t.id === "o")).toBe(false);
  });
  it("applies queued notification actions", () => {
    const r = act(demo(), NOON, { type: "queue", queue: [{ type: "done", taskId: "b", day: "2026-12-16", title: "", atMillis: NOON - 1000 }] });
    expect(r.state.tasks.find((t) => t.id === "b")!.completedAt).not.toBeNull();
  });
  it("rolls the day over before acting", () => {
    const s = demo();
    s.lastDailyCycle = "2026-12-15";
    expect(act(s, NOON, { type: "refresh" }).state.lastDailyCycle).toBe("2026-12-16");
  });
  it("moves today's open one-offs and overdue ones to tomorrow", () => {
    const r = act(demo(), NOON, { type: "postpone" });
    const date = (id: string) => r.state.tasks.find((t) => t.id === id)!.date;
    expect([date("b"), date("o"), date("later")]).toEqual(["2026-12-17", "2026-12-17", "2026-12-17"]);
    expect(date("a")).toBe("2026-12-01"); // repeating: untouched
    expect(r.message).toBe("Moved 2 to tomorrow");
  });
  it("leaves finished one-offs where they are", () => {
    const done = act(demo(), NOON, { type: "complete", id: "b" }).state;
    expect(act(done, NOON, { type: "postpone" }).state.tasks.find((t) => t.id === "b")!.date).toBe("2026-12-16");
  });
  it("adds every task from a shared AI reply", () => {
    const r = act(demo(), NOON, { type: "share", text: '{"tasks": [{"title": "Gym"}, {"title": "Pay rent", "list": "chores"}]}' });
    expect(r.message).toBe("Added 2 tasks");
    expect(r.state.tasks.find((t) => t.title === "Pay rent")?.listId).toBe("l");
  });
  it("turns shared text into a task, keeping long text as notes", () => {
    const r = act(demo(), NOON, { type: "share", text: "Read this tomorrow https://example.com/a-long-article" });
    const t = r.state.tasks.find((x) => x.title.includes("https://example.com/a-long-article"))!;
    expect(r.state.notes.find((n) => n.id === t.noteIds[0])!.body).toBe("Read this tomorrow https://example.com/a-long-article");
    expect(t).toMatchObject({ title: "Read this https://example.com/a-long-article", date: "2026-12-17" });
    expect(r.message).toBe("Added");
  });
  it("uses a shared subject as the title and the text as notes", () => {
    const r = act(demo(), NOON, { type: "share", text: "Line one\nLine two", subject: "Recipe" });
    const recipe = r.state.tasks.find((x) => x.title === "Recipe")!;
    expect(recipe).toMatchObject({ date: "2026-12-16" });
    expect(r.state.notes.find((n) => n.id === recipe.noteIds[0])!.body).toBe("Line one\nLine two");
  });
  it("titles multi-line shares by their first line", () => {
    const r = act(demo(), NOON, { type: "share", text: "Groceries\nmilk\neggs" });
    const g = r.state.tasks.find((x) => x.title === "Groceries")!;
    expect(r.state.notes.find((n) => n.id === g.noteIds[0])!.body).toBe("Groceries\nmilk\neggs");
  });
  it("reports errors without throwing", () => {
    const r = act(demo(), NOON, { type: "complete", id: "missing" });
    expect(r.error).toBe("Task not found");
    expect(r.state.tasks).toHaveLength(4);
  });
  it("rejects an empty title", () => {
    expect(act(demo(), NOON, { type: "add", text: "   " }).error).toBe("Give the task a name");
  });
});

describe("parse", () => {
  it("returns chips for the live preview", () => {
    expect(parse("Gym every monday 7am #chores", demo(), NOON)).toMatchObject({
      title: "Gym", time: "07:00", listName: "Chores", listColor: "#C8651B", repeatLabel: "Weekly on Mon",
      listId: "l", repeat: { every: 1, unit: "week", weekdays: [0] },
    });
  });
  it("labels relative dates", () => {
    expect(parse("Pay rent tomorrow", demo(), NOON).dateLabel).toBe("Tomorrow");
    expect(parse("Pay rent", demo(), NOON).dateLabel).toBe("Today");
  });
});

describe("call (string bridge)", () => {
  it("round-trips JSON for the native side", () => {
    const out = JSON.parse(call(JSON.stringify({ fn: "view", state: demo(), now: NOON })));
    expect(out.day).toBe("2026-12-16");
  });
  it("reports the zone offsets the isolate uses", () => {
    const out = JSON.parse(call(JSON.stringify({ fn: "tz", probes: [NOON] })));
    expect(out).toEqual([new Date(NOON).getTimezoneOffset()]);
  });
  it("turns bad input into an error object", () => {
    expect(JSON.parse(call("{oops")).error).toBeTruthy();
  });
});

describe("day planner", () => {
  const planned = () => {
    const s = demo();
    s.settings.planner.enabled = true;
    return s;
  };
  it("view carries the phase", () => {
    expect(view(planned(), new Date(2026, 11, 17, 2).getTime()).phase.kind).toBe("sleep");
    expect(view(demo(), NOON).phase.kind).toBe("day");
  });
  it("parse warns about sleep", () => {
    expect(parse("Call mum 23:30", planned(), NOON).sleep).toEqual({ from: "23:00", to: "07:00", suggest: { date: "2026-12-17", time: "07:30" } });
    expect(parse("Call mum 23:30", demo(), NOON).sleep).toBeNull();
  });
  it("view settings carry the sleep island style", () => {
    const s = planned();
    s.settings.planner.sleepIsland = "hidden";
    expect(view(s, NOON).settings.sleepIsland).toBe("hidden");
    expect(view(demo(), NOON).settings.sleepIsland).toBe("moon");
    expect(view(s, NOON).settings.planner).toBe(true);
    expect(view(demo(), NOON).settings.planner).toBe(false);
  });
  it("conflict call checks an editor time against sleep", () => {
    const req = (state: unknown) => JSON.parse(call(JSON.stringify({ fn: "conflict", state, date: "2026-12-16", time: "23:30" })));
    expect(req(planned())).toEqual({ sleep: { from: "23:00", to: "07:00", suggest: { date: "2026-12-17", time: "07:30" } } });
    expect(req(demo())).toEqual({ sleep: null });
  });
  it("view carries the arc dial", () => {
    const d = view(demo(), NOON).dial;
    expect(d.from).toBe(NOON - 2 * 3600_000);
    expect(d.to).toBe(NOON + 4 * 3600_000);
    expect(d.now).toBe(NOON);
    expect(Array.isArray(d.marks)).toBe(true);
  });
  it("island disrupt action", () => {
    const r = act(planned(), NOON, { type: "disrupt", kind: "off" });
    expect(r.state.disruptions).toHaveLength(1);
    expect(r.message).toBe("Off day");
    const u = act(r.state, NOON, { type: "undisrupt" });
    expect(u.state.disruptions).toEqual([]);
    expect(u.message).toBe("Back to normal");
  });
});

describe("notes on the island", () => {
  const withNote = () => {
    const s = demo();
    s.notes = [{ id: "n1", title: "Exercises", body: "- [ ] Squats\n- [x] Bench", createdAt: "", updatedAt: "" }];
    s.tasks.find((t) => t.id === "a")!.noteIds = ["n1"];
    return s;
  };
  it("view includes linked notes", () => {
    const v = view(withNote(), NOON);
    expect(v.open.find((t) => t.id === "a")!.notes).toEqual([{ id: "n1", title: "Exercises", body: "- [ ] Squats\n- [x] Bench" }]);
    expect(v.open.find((t) => t.id === "b")!.notes).toEqual([]);
  });
  it("noteTick toggles a line", () => {
    const r = act(withNote(), NOON, { type: "noteTick", noteId: "n1", line: 0 });
    expect(r.error).toBeUndefined();
    expect(r.message).toBeUndefined();
    expect(r.state.notes[0].body).toBe("- [x] Squats\n- [x] Bench");
  });
});

describe("haunt on the island", () => {
  it("lists haunting tasks with age and tier, and a hot one comes before untimed today", () => {
    const s = demo();
    s.tasks.push(oneOff({ id: "h", title: "Fix bike", haunt: { since: "2026-12-06", nudge: null } }));
    Object.assign(s.tasks.find((t) => t.id === "b")!, { completedAt: "2026-12-16T10:00:00.000Z", completedDay: "2026-12-16" });
    const v = view(s, NOON);
    expect(v.haunting.map((t) => [t.id, t.haunt])).toEqual([["h", { age: 10, tier: "hot" }]]);
    expect(v.open.find((t) => t.id === "a")!.haunt).toBeNull();
    expect(v.current).toBe("h");
  });
});

describe("pill queue", () => {
  it("is the engine's pill order", () => {
    const s = demo();
    s.tasks.push(oneOff({ id: "h", title: "Fix bike", haunt: { since: "2026-12-15", nudge: null } }));
    expect(view(s, NOON).queue).toEqual(["b", "a", "o", "h"]);
  });
});
