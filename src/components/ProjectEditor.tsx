import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Project, UpsertProjectPayload } from "../types/quests";
import { Sheet } from "./Sheet";

interface Props {
  open: boolean;
  initial: Project | null;
  onClose: () => void;
  onSave: (p: UpsertProjectPayload) => boolean;
  onDelete: (id: string) => void;
}

export function ProjectEditor({ open, initial, onClose, onSave, onDelete }: Props) {
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(initial?.title ?? "");
    setNotes(initial?.notes ?? "");
    setConfirm(false);
  }, [open, initial]);

  const footer = (
    <>
      {initial && (
        <button
          type="button"
          className={`btn ${confirm ? "btn--danger" : "btn--icon"}`}
          aria-label="Delete project"
          onClick={() => {
            if (!confirm) return setConfirm(true);
            onDelete(initial.id);
            onClose();
          }}
        >
          <Trash2 size={17} />
          {confirm && "Tap again to delete"}
        </button>
      )}
      <button
        type="button"
        className="btn btn--primary"
        style={{ flex: 1 }}
        disabled={!title.trim()}
        onClick={() => onSave({ id: initial?.id ?? null, title, notes }) && onClose()}
      >
        {initial ? "Save" : "Add project"}
      </button>
    </>
  );

  return (
    <Sheet open={open} title={initial ? "Edit project" : "New project"} onClose={onClose} footer={footer}>
      <div className="field">
        <label htmlFor="p-title">Project</label>
        <input id="p-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Move house" maxLength={60} autoFocus={!initial} />
      </div>
      <div className="field">
        <label htmlFor="p-notes">Notes</label>
        <textarea id="p-notes" className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
      </div>
      {initial && <span className="hint">Deleting a project keeps its tasks.</span>}
    </Sheet>
  );
}
