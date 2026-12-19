import { describe, expect, it } from "vitest";
import { addShared, upsertTask } from "./actions";
import { parseTasksReply } from "./ai";
import { deleteNote, linkNotes, noteLines, notesFor, searchNotes, tasksFor, toggleNoteLine, upsertNote } from "./notes";
import { applyRollover } from "./rollover";
import { makeState, makeTask, oneOff } from "./testUtils";

const NOW = new Date(2026, 11, 18, 12, 0); // Friday
const LATER = new Date(2026, 11, 18, 13, 0);

describe("notes", () => {
  it("upsertNote creates and edits", () => {
    const a = upsertNote(makeState(NOW), NOW, { id: null, title: " Exercises ", body: "- [ ] Squats" });
    const n = a.state.notes[0];
    expect(n).toMatchObject({ id: a.id, title: "Exercises", body: "- [ ] Squats", createdAt: NOW.toISOString(), updatedAt: NOW.toISOString() });
    const b = upsertNote(a.state, LATER, { id: a.id, title: "Exercises", body: "- [ ] Squats\n- [ ] Bench" });
    expect(b.id).toBe(a.id);
    expect(b.state.notes).toHaveLength(1);
    expect(b.state.notes[0]).toMatchObject({ createdAt: NOW.toISOString(), updatedAt: LATER.toISOString(), body: "- [ ] Squats\n- [ ] Bench" });
  });
  it("an untitled note takes its first line", () => {
    const r = upsertNote(makeState(NOW), NOW, { id: null, title: "", body: "\nWho to pay: Ali\nWhy: rent" });
    expect(r.state.notes[0].title).toBe("Who to pay: Ali");
  });
  it("deleteNote unlinks everywhere", () => {
    let s = makeState(NOW, [oneOff({ id: "a" }), makeTask({ id: "b" })]);
    const r = upsertNote(s, NOW, { id: null, title: "N", body: "" });
    s = linkNotes(linkNotes(r.state, NOW, "a", [r.id]).state, NOW, "b", [r.id]).state;
    expect(tasksFor(s, r.id).map((t) => t.id)).toEqual(["a", "b"]);
    s = deleteNote(s, NOW, r.id).state;
    expect(s.notes).toEqual([]);
    expect(s.tasks.every((t) => t.noteIds.length === 0)).toBe(true);
  });
  it("linkNotes ignores unknown ids and notesFor keeps link order", () => {
    let s = makeState(NOW, [oneOff({ id: "a" })]);
    const x = upsertNote(s, NOW, { id: null, title: "X", body: "" });
    const y = upsertNote(x.state, NOW, { id: null, title: "Y", body: "" });
    s = linkNotes(y.state, NOW, "a", [y.id, "nope", x.id]).state;
    expect(notesFor(s, "a").map((n) => n.title)).toEqual(["Y", "X"]);
  });
  it("toggleNoteLine flips one checkbox", () => {
    const r = upsertNote(makeState(NOW), NOW, { id: null, title: "Gym", body: "Warm up\n- [ ] Squats\n- [x] Bench" });
    const s = toggleNoteLine(r.state, LATER, r.id, 1).state;
    expect(s.notes[0].body).toBe("Warm up\n- [x] Squats\n- [x] Bench");
    expect(toggleNoteLine(s, LATER, r.id, 2).state.notes[0].body).toBe("Warm up\n- [x] Squats\n- [ ] Bench");
    expect(toggleNoteLine(s, LATER, r.id, 0).state.notes[0].body).toBe(s.notes[0].body);
  });
  it("noteLines reads checklists and text", () => {
    expect(noteLines("Warm up\n- [ ] Squats\n- [x] Bench\n")).toEqual([
      { kind: "text", text: "Warm up", done: false },
      { kind: "check", text: "Squats", done: false },
      { kind: "check", text: "Bench", done: true },
      { kind: "text", text: "", done: false },
    ]);
  });
  it("searchNotes matches body text", () => {
    const r = upsertNote(makeState(NOW), NOW, { id: null, title: "Rent", body: "IBAN GB12 3456" });
    expect(searchNotes(r.state, "gb12").map((n) => n.id)).toEqual([r.id]);
    expect(searchNotes(r.state, "rent")).toHaveLength(1);
    expect(searchNotes(r.state, "milk")).toHaveLength(0);
  });
  it("upsertTask can create a note with the task", () => {
    const r = upsertTask(makeState(NOW), NOW, { id: null, title: "Pay rent", listId: null, date: null, time: null, repeat: null, subtasks: [], newNote: { title: "Pay rent", body: "Ali, IBAN 123" } });
    const t = r.state.tasks[0];
    expect(r.state.notes).toHaveLength(1);
    expect(t.noteIds).toEqual([r.state.notes[0].id]);
  });
});

describe("ticks reset when the repeating task is due", () => {
  // Gym on Mondays and Thursdays (weekdays 0 = Monday .. 6 = Sunday), anchored on Monday 14 Dec.
  const gym = () => makeTask({ id: "gym", date: "2026-12-14", repeat: { every: 1, unit: "week", weekdays: [0, 3] } });
  const setup = (last: Date) => {
    let s = makeState(last, [gym(), oneOff({ id: "shop" })]);
    const g = upsertNote(s, last, { id: null, title: "Exercises", body: "- [x] Squats\n- [x] Bench" });
    const l = upsertNote(g.state, last, { id: null, title: "List", body: "- [x] Milk" });
    s = linkNotes(linkNotes(l.state, last, "gym", [g.id]).state, last, "shop", [l.id]).state;
    return s;
  };
  it("rollover into Tuesday keeps ticks", () => {
    const s = setup(new Date(2026, 11, 14, 12));
    applyRollover(s, new Date(2026, 11, 15, 12));
    expect(s.notes.map((n) => n.body)).toEqual(["- [x] Squats\n- [x] Bench", "- [x] Milk"]);
  });
  it("rollover into Thursday clears the gym note only", () => {
    const s = setup(new Date(2026, 11, 16, 12));
    applyRollover(s, new Date(2026, 11, 17, 12));
    expect(s.notes.map((n) => n.body)).toEqual(["- [ ] Squats\n- [ ] Bench", "- [x] Milk"]);
  });
  it("a skipped due day still clears", () => {
    const s = setup(new Date(2026, 11, 16, 12));
    applyRollover(s, new Date(2026, 11, 19, 12));
    expect(s.notes[0].body).toBe("- [ ] Squats\n- [ ] Bench");
  });
});

describe("shared text and AI notes", () => {
  it("share with a link makes a note", () => {
    const r = addShared(makeState(NOW), NOW, "https://ex.com/rent");
    expect(r.state.tasks).toHaveLength(1);
    expect(r.state.notes).toHaveLength(1);
    expect(r.state.notes[0].body).toBe("https://ex.com/rent");
    expect(r.state.tasks[0].noteIds).toEqual([r.state.notes[0].id]);
    expect(addShared(makeState(NOW), NOW, "Buy milk").state.notes).toEqual([]);
  });
  it("a shared subject titles the task and the text becomes its note", () => {
    const r = addShared(makeState(NOW), NOW, "Line one\nLine two", "Recipe");
    expect(r.state.tasks[0].title).toBe("Recipe");
    expect(r.state.notes[0]).toMatchObject({ title: "Recipe", body: "Line one\nLine two" });
  });
  it("AI notes become notes", () => {
    const reply = '{"tasks": [{"title": "Gym", "notes": "3 sets"}, {"title": "Read"}]}';
    const parsed = parseTasksReply(reply, "2026-12-18");
    expect(parsed.tasks[0].newNote).toEqual({ title: "Gym", body: "3 sets" });
    expect(parsed.tasks[1].newNote).toBeUndefined();
    const s = addShared(makeState(NOW), NOW, "```json\n" + reply + "\n```").state;
    expect(s.notes.map((n) => n.body)).toEqual(["3 sets"]);
    expect(s.tasks.find((t) => t.title === "Gym")!.noteIds).toEqual([s.notes[0].id]);
  });
});
