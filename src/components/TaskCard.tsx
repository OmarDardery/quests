import {
  Bell,
  Check,
  ChevronDown,
  Minus,
  Play,
  Plus,
  Repeat,
} from "lucide-react";
import { useState } from "react";
import { describeRepeat } from "../engine/schedule";
import { Project, Task } from "../types/quests";

export interface TaskHandlers {
  onToggle: (t: Task) => void;
  onStep: (id: string, delta: number) => void;
  onToggleChecklist: (taskId: string, itemId: string) => void;
  onFocus: (t: Task) => void;
  onEdit: (t: Task) => void;
}

interface Props extends TaskHandlers {
  task: Task;
  done: boolean;
  project?: Project;
  /** Short label for an overdue or future date, shown in the meta line. */
  dateLabel?: string;
  dateTone?: "warning" | "muted";
  /** A routine shown on a future day: it can be opened, not completed. */
  preview?: boolean;
}

export function TaskCard({
  task: t,
  done,
  project,
  dateLabel,
  dateTone = "muted",
  preview = false,
  onToggle,
  onStep,
  onToggleChecklist,
  onFocus,
  onEdit,
}: Props) {
  const [open, setOpen] = useState(false);
  const multi = t.targetCount > 1;
  const steps = t.checklist.length;
  const stepsDone = t.checklist.filter((c) => c.done).length;
  const repeat = describeRepeat(t);

  return (
    <article
      className="task"
      data-done={done}
      data-preview={preview || undefined}
    >
      {preview ? (
        <span className="check check--preview" aria-hidden />
      ) : (
        <button
          type="button"
          className="check"
          aria-pressed={done}
          aria-label={
            done ? `Mark "${t.title}" not done` : `Mark "${t.title}" done`
          }
          onClick={() => onToggle(t)}
        >
          <Check size={16} strokeWidth={3} />
        </button>
      )}

      <div className="task__body">
        <button type="button" className="task__title" onClick={() => onEdit(t)}>
          {t.title}
        </button>
        <div className="task__meta">
          {dateLabel && (
            <span
              className={dateTone === "warning" ? "tone-warning" : undefined}
            >
              {dateLabel}
            </span>
          )}
          {repeat && (
            <span>
              <Repeat size={11} aria-hidden /> {repeat}
            </span>
          )}
          {t.kind === "weekly" && <span>This week</span>}
          {t.reminderTime && (
            <span>
              <Bell size={11} aria-hidden /> {t.reminderTime}
            </span>
          )}
          {project && <span>{project.title}</span>}
          {steps > 0 && (
            <button
              type="button"
              className="task__steps"
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
            >
              {stepsDone}/{steps} steps <ChevronDown size={12} aria-hidden />
            </button>
          )}
        </div>
        {open && steps > 0 && (
          <ul className="checklist">
            {t.checklist.map((c) => (
              <li key={c.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={c.done}
                    disabled={done}
                    onChange={() => onToggleChecklist(t.id, c.id)}
                  />
                  <span>{c.title}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>

      {!preview && (
        <div className="task__tools">
          {multi && !done ? (
            <div
              className="stepper"
              aria-label={`${t.currentCount} of ${t.targetCount} done`}
            >
              <button
                type="button"
                onClick={() => onStep(t.id, -1)}
                disabled={t.currentCount === 0}
                aria-label="One less"
              >
                <Minus size={14} />
              </button>
              <span className="num">
                {t.currentCount}/{t.targetCount}
              </span>
              <button
                type="button"
                onClick={() => onStep(t.id, 1)}
                aria-label="One more"
              >
                <Plus size={14} />
              </button>
            </div>
          ) : (
            !done && (
              <button
                type="button"
                className="btn btn--icon btn--quiet"
                onClick={() => onFocus(t)}
                aria-label={`Start a ${t.focusMinutes}-minute focus timer`}
              >
                <Play size={15} />
              </button>
            )
          )}
        </div>
      )}
    </article>
  );
}
