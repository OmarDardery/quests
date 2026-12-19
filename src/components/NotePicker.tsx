import { Check, Plus, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { haptic } from "../lib/haptics";
import { Note } from "../types/quests";
import { notePreview } from "../views/NotesView";
import { Sheet } from "./Sheet";

interface Props {
  open: boolean;
  notes: Note[];
  selected: string[];
  /** Title for "New note", usually the task's. */
  newTitle: string;
  onChange: (ids: string[]) => void;
  /** Creates a note and returns its id. */
  onNew: (title: string) => string | null;
  onClose: () => void;
}

/** Pick the notes a task links to, or make a new one. */
export function NotePicker({ open, notes, selected, newTitle, onChange, onNew, onClose }: Props) {
  const [q, setQ] = useState("");
  useEffect(() => {
    if (open) setQ("");
  }, [open]);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const sorted = notes.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return needle ? sorted.filter((n) => n.title.toLowerCase().includes(needle) || n.body.toLowerCase().includes(needle)) : sorted;
  }, [notes, q]);
  const flip = (id: string) => {
    haptic("selection");
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="Link notes"
      tall
      header={{ title: "Notes", right: <button type="button" className="link link--bold" onClick={onClose}>Done</button> }}
    >
      {notes.length > 0 && (
        <label className="search">
          <Search size={16} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes" aria-label="Search notes" />
        </label>
      )}
      <ul className="group">
        <li>
          <button
            type="button"
            className="cell tint"
            onClick={() => {
              haptic("light");
              const id = onNew(q.trim() || newTitle.trim());
              if (id) onChange([...selected, id]);
              onClose();
            }}
          >
            <Plus size={18} /> <span className="cell__label tint">New note{(q.trim() || newTitle.trim()) && ` “${q.trim() || newTitle.trim()}”`}</span>
          </button>
        </li>
        {shown.map((n) => (
          <li key={n.id}>
            <button type="button" className="cell" aria-pressed={selected.includes(n.id)} onClick={() => flip(n.id)}>
              <span className="cell__main">
                <span className="cell__label ellipsis">{n.title}</span>
                {notePreview(n) && <span className="cell__sub ellipsis">{notePreview(n)}</span>}
              </span>
              {selected.includes(n.id) && <Check size={20} className="tint" />}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
