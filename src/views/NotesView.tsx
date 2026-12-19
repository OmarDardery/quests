import { ChevronRight, NotebookText, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { searchNotes } from "../engine/notes";
import { haptic } from "../lib/haptics";
import { Note } from "../types/quests";
import { ViewCtx } from "./shared";

/** First non-empty body line that isn't just the title, without checklist marks. */
export function notePreview(n: Note): string {
  return (
    n.body
      .split("\n")
      .map((l) => l.replace(/^- \[( |x|X)\] ?/, "").trim())
      .find((l) => l && l !== n.title) ?? ""
  );
}

const linkedLabel = (n: number) => (n ? `Linked to ${n} task${n === 1 ? "" : "s"}` : "Not linked");

export function NotesView(ctx: ViewCtx & { onOpenNote: (id: string | null) => void }) {
  const state = ctx.app.state!;
  const [q, setQ] = useState("");
  const linked = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of state.tasks) for (const id of t.noteIds) m.set(id, (m.get(id) ?? 0) + 1);
    return m;
  }, [state.tasks]);
  const notes = useMemo(
    () => (q.trim() ? searchNotes(state, q) : state.notes).slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [state, q]
  );
  // Search also finds tasks, by title or through their notes.
  const tasks = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return [];
    const hit = new Set(notes.map((n) => n.id));
    return state.tasks.filter((t) => (t.repeat || !t.completedAt) && (t.title.toLowerCase().includes(needle) || t.noteIds.some((id) => hit.has(id))));
  }, [state.tasks, notes, q]);

  return (
    <>
      <div className="page-top">
        <span />
        <button type="button" className="icon-btn icon-btn--fill" aria-label="New note" onClick={() => (haptic("light"), ctx.onOpenNote(null))}>
          <Plus size={20} />
        </button>
      </div>
      <h1 className="large-title">Notes</h1>
      <label className="search">
        <Search size={16} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes and tasks" aria-label="Search notes and tasks" />
      </label>

      {state.notes.length === 0 && !q && (
        <p className="footnote footnote--pad">Notes hold what a task needs: exercises for Gym, lunch options, who to pay and why. Link one from a task's details.</p>
      )}
      {q && notes.length === 0 && tasks.length === 0 && <p className="footnote footnote--pad">Nothing matches “{q.trim()}”.</p>}

      {notes.length > 0 && (
        <>
          {q && <p className="group-title">Notes</p>}
          <ul className="group">
            {notes.map((n) => {
              const preview = notePreview(n);
              return (
                <li key={n.id}>
                  <button type="button" className="cell" onClick={() => (haptic("light"), ctx.onOpenNote(n.id))}>
                    <span className="tile-icon" style={{ background: "var(--yellow)" }}><NotebookText size={16} /></span>
                    <span className="cell__main">
                      <span className="cell__label ellipsis">{n.title}</span>
                      <span className="cell__sub ellipsis">{preview ? `${preview} · ` : ""}{linkedLabel(linked.get(n.id) ?? 0)}</span>
                    </span>
                    <ChevronRight size={18} className="cell__chev" />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {tasks.length > 0 && (
        <>
          <p className="group-title">Tasks</p>
          <ul className="group">
            {tasks.map((t) => (
              <li key={t.id}>
                <button type="button" className="cell" onClick={() => (haptic("light"), ctx.open(t))}>
                  <span className="cell__label ellipsis">{t.title}</span>
                  <ChevronRight size={18} className="cell__chev" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
