/** Notes: their own items, linked from tasks. A line "- [ ] x" / "- [x] x" is a checklist item. Pure. */
import { AppState, Note, Task } from "../types/quests";
import type { ActionResult } from "./actions";
import { addDays } from "./dates";
import { occursOn } from "./schedule";
import { newId } from "./seed";

const CHECK = /^- \[( |x|X)\] ?(.*)$/;
const MAX_TITLE = 80;

export type NoteLine = { kind: "check" | "text"; text: string; done: boolean };

export function noteLines(body: string): NoteLine[] {
  return body.split("\n").map((line) => {
    const m = CHECK.exec(line);
    return m ? { kind: "check", text: m[2], done: m[1] !== " " } : { kind: "text", text: line, done: false };
  });
}

/** The title, or the first non-empty line of the body, or "Note". */
function titleOf(title: string, body: string): string {
  const t = title.trim() || body.split("\n").map((l) => l.replace(CHECK, "$2").trim()).find(Boolean) || "Note";
  return t.slice(0, MAX_TITLE);
}

/** Adds a note to `s` (mutates) and returns it. */
export function addNote(s: AppState, now: Date, title: string, body: string): Note {
  const at = now.toISOString();
  const note: Note = { id: newId("n"), title: titleOf(title, body), body, createdAt: at, updatedAt: at };
  s.notes.push(note);
  return note;
}

export function upsertNote(state: AppState, now: Date, p: { id: string | null; title: string; body: string }): ActionResult & { id: string } {
  const s = structuredClone(state);
  const existing = p.id ? s.notes.find((n) => n.id === p.id) : undefined;
  if (!existing) return { state: s, events: [], id: addNote(s, now, p.title, p.body).id };
  existing.title = titleOf(p.title, p.body);
  existing.body = p.body;
  existing.updatedAt = now.toISOString();
  return { state: s, events: [], id: existing.id };
}

export function deleteNote(state: AppState, _now: Date, id: string): ActionResult {
  const s = structuredClone(state);
  s.notes = s.notes.filter((n) => n.id !== id);
  for (const t of s.tasks) t.noteIds = t.noteIds.filter((n) => n !== id);
  return { state: s, events: [] };
}

export function linkNotes(state: AppState, _now: Date, taskId: string, noteIds: string[]): ActionResult {
  const s = structuredClone(state);
  const t = s.tasks.find((x) => x.id === taskId);
  if (!t) throw new Error("Task not found");
  const known = new Set(s.notes.map((n) => n.id));
  t.noteIds = [...new Set(noteIds)].filter((id) => known.has(id));
  return { state: s, events: [] };
}

export function toggleNoteLine(state: AppState, now: Date, noteId: string, line: number): ActionResult {
  const s = structuredClone(state);
  const n = s.notes.find((x) => x.id === noteId);
  if (!n) throw new Error("Note not found");
  const lines = n.body.split("\n");
  const m = CHECK.exec(lines[line] ?? "");
  if (!m) return { state: s, events: [] };
  lines[line] = `- [${m[1] === " " ? "x" : " "}] ${m[2]}`;
  n.body = lines.join("\n");
  n.updatedAt = now.toISOString();
  return { state: s, events: [] };
}

export function notesFor(state: AppState, taskId: string): Note[] {
  const t = state.tasks.find((x) => x.id === taskId);
  if (!t) return [];
  const byId = new Map(state.notes.map((n) => [n.id, n]));
  return t.noteIds.map((id) => byId.get(id)).filter((n): n is Note => !!n);
}

export function tasksFor(state: AppState, noteId: string): Task[] {
  return state.tasks.filter((t) => t.noteIds.includes(noteId));
}

export function searchNotes(state: AppState, q: string): Note[] {
  const needle = q.trim().toLowerCase();
  if (!needle) return [];
  return state.notes.filter((n) => n.title.toLowerCase().includes(needle) || n.body.toLowerCase().includes(needle));
}

/**
 * Rollover part: clears ticks in notes linked to a repeating task that came round in (from, to],
 * so a Gym checklist starts fresh each session. Mutates `state`.
 */
export function clearTicks(state: AppState, from: string, to: string): void {
  const ids = new Set<string>();
  for (const t of state.tasks) {
    if (!t.repeat || !t.noteIds.length) continue;
    for (let d = addDays(from, 1), n = 0; d <= to && n < 60; d = addDays(d, 1), n++) {
      if (occursOn(t, d)) {
        t.noteIds.forEach((id) => ids.add(id));
        break;
      }
    }
  }
  for (const n of state.notes) {
    if (ids.has(n.id) && /^- \[[xX]\]/m.test(n.body)) n.body = n.body.replace(/^- \[[xX]\]/gm, "- [ ]");
  }
}
