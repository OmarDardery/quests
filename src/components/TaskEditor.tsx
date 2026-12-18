import { Plus, Sparkles, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Project, RepeatRule, Slot, Task, TaskKind, UpsertTaskPayload, Weight } from "../types/quests";
import { Sheet } from "./Sheet";

export interface TaskDefaults {
  kind: TaskKind;
  projectId: string | null;
  dueDate: string | null;
}

interface Props {
  open: boolean;
  initial: Task | null;
  defaults: TaskDefaults;
  projects: Project[];
  today: string;
  onClose: () => void;
  onSave: (p: UpsertTaskPayload) => boolean;
  onDelete: (id: string) => void;
  onBreakdown: (title: string, notes: string, apply: (steps: string[]) => void) => void;
}

const KINDS: { id: TaskKind; label: string; hint: string }[] = [
  { id: "todo", label: "To-do", hint: "Do it once. Give it a date to put it on that day." },
  { id: "routine", label: "Routine", hint: "Repeats on a schedule and counts toward that day." },
  { id: "weekly", label: "Weekly", hint: "Do it once a week, any day. Resets each week." },
];
const SLOTS: { id: Slot; label: string }[] = [
  { id: "morning", label: "Morning" },
  { id: "afternoon", label: "Afternoon" },
  { id: "evening", label: "Evening" },
  { id: "anytime", label: "Anytime" },
];
const DAYS = ["M", "T", "W", "T", "F", "S", "S"];
const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const WEIGHTS: { w: Weight; label: string }[] = [
  { w: 1, label: "Light" },
  { w: 2, label: "Normal" },
  { w: 3, label: "Heavy" },
];

type RepeatMode = RepeatRule["type"];

export function TaskEditor({ open, initial, defaults, projects, today, onClose, onSave, onDelete, onBreakdown }: Props) {
  const [kind, setKind] = useState<TaskKind>("todo");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [mode, setMode] = useState<RepeatMode>("daily");
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4]);
  const [every, setEvery] = useState(2);
  const [monthDay, setMonthDay] = useState(1);
  const [slot, setSlot] = useState<Slot>("anytime");
  const [reminder, setReminder] = useState("");
  const [due, setDue] = useState("");
  const [projectId, setProjectId] = useState<string | null>(null);
  const [weight, setWeight] = useState<Weight>(2);
  const [target, setTarget] = useState(1);
  const [checklist, setChecklist] = useState<string[]>([]);
  const [focus, setFocus] = useState(25);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    const t = initial;
    setKind(t?.kind ?? defaults.kind);
    setTitle(t?.title ?? "");
    setNotes(t?.notes ?? "");
    const r = t?.repeat ?? { type: "daily" as const };
    setMode(r.type);
    setDays(r.type === "weekdays" ? r.days : [0, 1, 2, 3, 4]);
    setEvery(r.type === "interval" ? r.every : 2);
    setMonthDay(r.type === "monthly" ? r.day : Number(today.slice(8)));
    setSlot(t?.slot ?? "anytime");
    setReminder(t?.reminderTime ?? "");
    setDue(t ? t.dueDate ?? "" : defaults.dueDate ?? "");
    setProjectId(t?.projectId ?? defaults.projectId);
    setWeight(t?.weight ?? 2);
    setTarget(t?.targetCount ?? 1);
    setChecklist(t?.checklist.map((c) => c.title) ?? []);
    setFocus(t?.focusMinutes ?? 25);
    setConfirmDelete(false);
  }, [open, initial, defaults, today]);

  const repeat = (): RepeatRule => {
    switch (mode) {
      case "weekdays":
        return { type: "weekdays", days: days.length ? [...days].sort() : [0] };
      case "interval":
        return { type: "interval", every: Math.max(2, every), anchor: initial?.repeat?.type === "interval" ? initial.repeat.anchor : today };
      case "monthly":
        return { type: "monthly", day: Math.min(31, Math.max(1, monthDay)) };
      default:
        return { type: "daily" };
    }
  };

  const save = () => {
    const ok = onSave({
      id: initial?.id ?? null,
      title,
      notes,
      kind,
      projectId,
      weight,
      targetCount: target,
      checklist,
      focusMinutes: focus,
      dueDate: kind === "todo" ? due || null : null,
      repeat: kind === "routine" ? repeat() : null,
      slot,
      reminderTime: reminder || null,
    });
    if (ok) onClose();
  };

  const footer = (
    <>
      {initial && (
        <button
          type="button"
          className={`btn ${confirmDelete ? "btn--danger" : "btn--icon"}`}
          onClick={() => {
            if (!confirmDelete) return setConfirmDelete(true);
            onDelete(initial.id);
            onClose();
          }}
          aria-label="Delete task"
        >
          <Trash2 size={17} />
          {confirmDelete && "Tap again to delete"}
        </button>
      )}
      <button type="button" className="btn btn--primary" style={{ flex: 1 }} onClick={save} disabled={!title.trim()}>
        {initial ? "Save" : "Add task"}
      </button>
    </>
  );

  return (
    <Sheet open={open} title={initial ? "Edit task" : "New task"} onClose={onClose} footer={footer}>
      <div className="field">
        <label htmlFor="t-title">Task</label>
        <input id="t-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Clean the kitchen" maxLength={80} autoFocus={!initial} />
      </div>

      <div className="field">
        <span className="field__label">Type</span>
        <div className="seg" role="group" aria-label="Type">
          {KINDS.map((k) => (
            <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>
              {k.label}
            </button>
          ))}
        </div>
        <span className="hint">{KINDS.find((k) => k.id === kind)?.hint}</span>
      </div>

      {kind === "routine" && (
        <div className="field">
          <span className="field__label">Repeats</span>
          <div className="choices">
            {(
              [
                ["daily", "Every day"],
                ["weekdays", "On days"],
                ["interval", "Every N days"],
                ["monthly", "Monthly"],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" className="choice" aria-pressed={mode === id} onClick={() => setMode(id)}>
                {label}
              </button>
            ))}
          </div>
          {mode === "weekdays" && (
            <div className="choices">
              {DAYS.map((d, i) => (
                <button
                  key={i}
                  type="button"
                  className="choice choice--round"
                  aria-pressed={days.includes(i)}
                  aria-label={DAY_NAMES[i]}
                  onClick={() => setDays((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]))}
                >
                  {d}
                </button>
              ))}
            </div>
          )}
          {mode === "interval" && (
            <label className="inline-num">
              Every
              <input className="input" type="number" inputMode="numeric" min={2} max={60} value={every} onChange={(e) => setEvery(Number(e.target.value))} />
              days, starting today
            </label>
          )}
          {mode === "monthly" && (
            <label className="inline-num">
              On day
              <input className="input" type="number" inputMode="numeric" min={1} max={31} value={monthDay} onChange={(e) => setMonthDay(Number(e.target.value))} />
              of each month
            </label>
          )}
        </div>
      )}

      {kind === "todo" && (
        <div className="field">
          <label htmlFor="t-due">Due</label>
          <div className="row" style={{ gap: 6 }}>
            <input id="t-due" className="input" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            {due && (
              <button type="button" className="btn btn--icon" onClick={() => setDue("")} aria-label="Remove due date">
                <X size={16} />
              </button>
            )}
          </div>
          <span className="hint">{due ? "Counts toward that day. If it slips, it waits at the top of Today." : "No date: it stays in Upcoming until you do it."}</span>
        </div>
      )}

      {kind !== "weekly" && (
        <div className="grid-2">
          <div className="field">
            <label htmlFor="t-slot">Time of day</label>
            <select id="t-slot" className="select" value={slot} onChange={(e) => setSlot(e.target.value as Slot)}>
              {SLOTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="t-rem">Reminder</label>
            <div className="row" style={{ gap: 6 }}>
              <input id="t-rem" className="input" type="time" value={reminder} onChange={(e) => setReminder(e.target.value)} />
              {reminder && (
                <button type="button" className="btn btn--icon" onClick={() => setReminder("")} aria-label="Remove reminder">
                  <X size={16} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {kind !== "weekly" && (
        <div className="field">
          <span className="field__label">Weight</span>
          <div className="seg" role="group" aria-label="Weight">
            {WEIGHTS.map((w) => (
              <button key={w.w} type="button" aria-pressed={weight === w.w} onClick={() => setWeight(w.w)}>
                {w.label}
              </button>
            ))}
          </div>
          <span className="hint">How much of the day's progress this task is worth.</span>
        </div>
      )}

      <div className="field">
        <label htmlFor="t-project">Project</label>
        <select id="t-project" className="select" value={projectId ?? ""} onChange={(e) => setProjectId(e.target.value || null)}>
          <option value="">None</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="t-target">Times to do it</label>
          <input id="t-target" className="input" type="number" inputMode="numeric" min={1} max={99} value={target} onChange={(e) => setTarget(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="t-focus">Focus timer (min)</label>
          <input id="t-focus" className="input" type="number" inputMode="numeric" min={5} max={240} value={focus} onChange={(e) => setFocus(Number(e.target.value))} />
        </div>
      </div>

      <div className="field">
        <div className="spread">
          <span className="field__label">Checklist</span>
          <button type="button" className="btn btn--sm btn--quiet" onClick={() => onBreakdown(title, notes, (list) => setChecklist(list))} disabled={!title.trim()}>
            <Sparkles size={14} /> Break down with AI
          </button>
        </div>
        <div className="stack" style={{ gap: 6 }}>
          {checklist.map((o, i) => (
            <div key={i} className="row" style={{ gap: 6 }}>
              <input className="input" value={o} onChange={(e) => setChecklist((cur) => cur.map((x, j) => (j === i ? e.target.value : x)))} aria-label={`Step ${i + 1}`} />
              <button type="button" className="btn btn--icon" onClick={() => setChecklist((cur) => cur.filter((_, j) => j !== i))} aria-label="Remove step">
                <X size={16} />
              </button>
            </div>
          ))}
          <button type="button" className="btn btn--sm" onClick={() => setChecklist((cur) => [...cur, ""])}>
            <Plus size={14} /> Add step
          </button>
        </div>
      </div>

      <div className="field">
        <label htmlFor="t-notes">Notes</label>
        <textarea id="t-notes" className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
      </div>
    </Sheet>
  );
}
