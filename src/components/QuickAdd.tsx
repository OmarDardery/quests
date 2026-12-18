import { ArrowUp, Plus } from "lucide-react";
import { useState } from "react";

export function QuickAdd({ onAdd }: { onAdd: (title: string, mode: "today" | "routine") => boolean }) {
  const [title, setTitle] = useState("");
  const [mode, setMode] = useState<"today" | "routine">("today");
  const submit = () => {
    if (!title.trim()) return;
    if (onAdd(title, mode)) setTitle("");
  };
  return (
    <form
      className="quickadd"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Plus size={18} aria-hidden className="quickadd__icon" />
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={mode === "today" ? "Add a task for today" : "Add a daily routine"}
        aria-label="Quick add"
        enterKeyHint="done"
        maxLength={80}
      />
      <div className="seg seg--sm" role="group" aria-label="Add as">
        <button type="button" aria-pressed={mode === "today"} onClick={() => setMode("today")}>
          Today
        </button>
        <button type="button" aria-pressed={mode === "routine"} onClick={() => setMode("routine")}>
          Daily
        </button>
      </div>
      {title.trim() && (
        <button type="submit" className="btn btn--icon btn--primary" aria-label="Add">
          <ArrowUp size={16} />
        </button>
      )}
    </form>
  );
}
