import { CornerDownLeft, Plus } from "lucide-react";
import { useState } from "react";

export function QuickAdd({ onAdd }: { onAdd: (title: string, kind: "daily" | "side") => boolean }) {
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<"side" | "daily">("side");
  const submit = () => {
    if (!title.trim()) return;
    if (onAdd(title, kind)) setTitle("");
  };
  return (
    <form
      className="quickadd"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Plus size={18} color="var(--text-3)" aria-hidden />
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={kind === "side" ? "Add a job for today…" : "Add a daily routine…"}
        aria-label="Quick add mission"
        enterKeyHint="done"
        maxLength={80}
      />
      <div className="kindtoggle" role="group" aria-label="Mission type">
        <button type="button" aria-pressed={kind === "side"} onClick={() => setKind("side")}>
          Today
        </button>
        <button type="button" aria-pressed={kind === "daily"} onClick={() => setKind("daily")}>
          Daily
        </button>
      </div>
      {title.trim() && (
        <button type="submit" className="btn btn--icon btn--sm btn--primary" aria-label="Add">
          <CornerDownLeft size={16} />
        </button>
      )}
    </form>
  );
}
