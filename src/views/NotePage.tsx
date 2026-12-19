import { ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { NoteBody } from "../components/NoteBody";
import { Page } from "../components/Page";
import { deleteNote, tasksFor, toggleNoteLine, upsertNote } from "../engine/notes";
import { describeRepeat } from "../engine/schedule";
import { dayLabel } from "../lib/format";
import { haptic } from "../lib/haptics";
import { ViewCtx } from "./shared";

const IDLE_MS = 600;

interface Props extends ViewCtx {
  noteId: string | null;
  /** Opened from a task's details: sits above the sheet and its tasks aren't tappable. */
  over?: boolean;
  back: string;
  onBack: () => void;
}

/** One note: title and body autosave; the body reads as a checklist when not being edited. */
export function NotePage({ noteId, over, back, onBack, ...ctx }: Props) {
  const { app, today } = ctx;
  const state = app.state!;
  const id = useRef(noteId);
  const note = id.current ? state.notes.find((n) => n.id === id.current) : undefined;
  const [title, setTitle] = useState(note?.title ?? "");
  const [body, setBody] = useState(note?.body ?? "");
  const [editing, setEditing] = useState(!note?.body);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const saved = useRef({ title, body });

  const save = useCallback(() => {
    if (saved.current.title === title && saved.current.body === body) return;
    if (!id.current && !title.trim() && !body.trim()) return;
    const r = app.act((s, now) => upsertNote(s, now, { id: id.current, title, body }));
    if (!r) return;
    saved.current = { title, body };
    if (!id.current) id.current = (r as ReturnType<typeof upsertNote>).id;
  }, [app, title, body]);

  useEffect(() => {
    const t = window.setTimeout(save, IDLE_MS);
    return () => window.clearTimeout(t);
  }, [save]);

  const close = () => {
    save();
    onBack();
  };
  const linked = id.current ? tasksFor(state, id.current) : [];

  return (
    <Page title={title.trim() || "Note"} back={back} onBack={close} over={over} plain>
      <ul className="group">
        <li className="cell cell--input">
          <input className="input-plain input-plain--title" value={title} onChange={(e) => setTitle(e.target.value)} onBlur={save} autoFocus={!noteId} placeholder="Title" aria-label="Title" />
        </li>
        <li className="cell cell--input note-editor">
          {editing || !note ? (
            <textarea
              className="input-plain note-text"
              value={body}
              autoFocus={!!note}
              onChange={(e) => setBody(e.target.value)}
              onBlur={() => (save(), body.trim() && setEditing(false))}
              placeholder={"Write here.\nStart a line with - [ ] to make a checklist."}
              aria-label="Note"
              rows={Math.max(6, body.split("\n").length + 1)}
            />
          ) : (
            <div className="note-view" onClick={() => {
              setBody(note.body);
              saved.current.body = note.body;
              setEditing(true);
            }}>
              <NoteBody note={note} onToggle={(line) => app.act((s, now) => toggleNoteLine(s, now, note.id, line))} />
            </div>
          )}
        </li>
      </ul>
      {!editing && note && <p className="footnote footnote--pad">Tap the text to edit it.</p>}

      {linked.length > 0 && (
        <>
          <p className="group-title">Linked tasks</p>
          <ul className="group">
            {linked.map((t) => {
              const sub = t.repeat ? describeRepeat(t.repeat, t.date) : t.date ? dayLabel(t.date, today) : "No date";
              return (
                <li key={t.id}>
                  {over ? (
                    <div className="cell">
                      <span className="cell__main"><span className="cell__label ellipsis">{t.title}</span><span className="cell__sub">{sub}</span></span>
                    </div>
                  ) : (
                    <button type="button" className="cell" onClick={() => (haptic("light"), ctx.open(t))}>
                      <span className="cell__main"><span className="cell__label ellipsis">{t.title}</span><span className="cell__sub">{sub}</span></span>
                      <ChevronRight size={18} className="cell__chev" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      {note && (
        <ul className="group">
          <li>
            <button
              type="button"
              className="cell cell--center tone-red"
              onClick={() => {
                if (!confirmDelete) return void (haptic("selection"), setConfirmDelete(true));
                haptic("heavy");
                app.act((s, now) => deleteNote(s, now, note.id), { undoLabel: `Deleted “${note.title}”` });
                onBack();
              }}
            >
              {confirmDelete ? "Tap again to delete" : "Delete Note"}
            </button>
          </li>
        </ul>
      )}
    </Page>
  );
}
