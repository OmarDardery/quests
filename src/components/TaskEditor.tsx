import { BellRing, CalendarDays, ChevronRight, Clock, Ghost, NotebookText, Plus, Repeat as RepeatIcon, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ReactNode, useEffect, useState } from "react";
import { describeRepeat } from "../engine/schedule";
import { dayLabel } from "../lib/format";
import { haptic } from "../lib/haptics";
import { Note, Repeat, Task, TaskList, UpsertTaskPayload } from "../types/quests";
import { ListBadge } from "./icons";
import { NoteBody } from "./NoteBody";
import { NotePicker } from "./NotePicker";
import { RepeatPicker } from "./RepeatPicker";
import { Sheet, Switch } from "./Sheet";
import { SleepConflict, SleepWarning } from "./SleepWarning";

interface Props {
  open: boolean;
  task: Task | null;
  draft: UpsertTaskPayload | null;
  lists: TaskList[];
  today: string;
  onClose: () => void;
  onSave: (p: UpsertTaskPayload) => boolean;
  onDelete: (id: string) => void;
  sleepCheck?: (date: string, time: string) => SleepConflict | null;
  notes: Note[];
  onOpenNote: (id: string) => void;
  /** Creates a note and returns its id. */
  onCreateNote: (title: string) => string | null;
  onToggleNoteLine: (noteId: string, line: number) => void;
}

type Open = "date" | "time" | "repeat" | "list" | null;

function Expand({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          className="expand"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ type: "spring", stiffness: 420, damping: 40 }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function TaskEditor({ open, task, draft, lists, today, onClose, onSave, onDelete, sleepCheck, notes, onOpenNote, onCreateNote, onToggleNoteLine }: Props) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [repeat, setRepeat] = useState<Repeat | null>(null);
  const [listId, setListId] = useState<string | null>(null);
  const [subtasks, setSubtasks] = useState<string[]>([]);
  const [noteIds, setNoteIds] = useState<string[]>([]);
  const [haunt, setHaunt] = useState<{ nudge: string | null } | null>(null);
  const [picking, setPicking] = useState(false);
  const [expanded, setExpanded] = useState<Open>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    const src = task
      ? { title: task.title, date: task.date, time: task.time, repeat: task.repeat, listId: task.listId, subtasks: task.subtasks.map((c) => c.title), noteIds: task.noteIds, haunt: task.haunt && { nudge: task.haunt.nudge } }
      : draft ?? { title: "", date: today, time: null, repeat: null, listId: null, subtasks: [] };
    setTitle(src.title);
    setDate(src.date);
    setTime(src.time);
    setRepeat(src.repeat);
    setListId(src.listId);
    setSubtasks(src.subtasks);
    setNoteIds(src.noteIds ?? []);
    setHaunt(src.haunt ?? null);
    setPicking(false);
    setExpanded(null);
    setConfirmDelete(false);
  }, [open, task, draft, today]);

  const list = lists.find((l) => l.id === listId) ?? null;
  const linked = noteIds.map((id) => notes.find((n) => n.id === id)).filter((n): n is Note => !!n);
  const toggleExpand = (o: Open) => {
    haptic("selection");
    setExpanded((cur) => (cur === o ? null : o));
  };
  const save = () => {
    const ok = onSave({
      id: task?.id ?? null,
      title,
      listId,
      date: repeat ? date ?? today : date,
      time,
      repeat,
      subtasks,
      noteIds,
      haunt: date || repeat ? null : haunt,
    });
    if (ok) onClose();
  };

  return (
    <>
    <Sheet
      open={open}
      onClose={onClose}
      label={task ? "Task details" : "New task"}
      tall
      header={{
        left: <button type="button" className="link" onClick={onClose}>Cancel</button>,
        title: task ? "Details" : "New Task",
        right: <button type="button" className="link link--bold" disabled={!title.trim()} onClick={save}>Done</button>,
      }}
    >
      <ul className="group">
        <li className="cell cell--input">
          <input className="input-plain input-plain--title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" aria-label="Title" />
        </li>
      </ul>

      <ul className="group">
        <li>
          <div className="cell">
            <span className="tile-icon" style={{ background: "var(--red)" }}><CalendarDays size={16} /></span>
            <button type="button" className="cell__main" onClick={() => date && toggleExpand("date")}>
              <span className="cell__label">{repeat ? "Starts" : "Date"}</span>
              {date && <span className="cell__sub tint">{dayLabel(date, today)}</span>}
            </button>
            <Switch
              checked={!!date}
              label="Date"
              onChange={(on) => {
                if (!on && repeat) return;
                setDate(on ? today : null);
                setExpanded(on ? "date" : null);
              }}
            />
          </div>
          <Expand open={expanded === "date" && !!date}>
            <div className="cell cell--input">
              <input type="date" className="input-plain" value={date ?? ""} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Date" />
            </div>
          </Expand>
        </li>
        <li>
          <div className="cell">
            <span className="tile-icon" style={{ background: "var(--blue)" }}><Clock size={16} /></span>
            <button type="button" className="cell__main" onClick={() => time && toggleExpand("time")}>
              <span className="cell__label">Time</span>
              {time && <span className="cell__sub tint">{time} · reminder</span>}
            </button>
            <Switch
              checked={!!time}
              label="Time"
              onChange={(on) => {
                setTime(on ? "09:00" : null);
                setExpanded(on ? "time" : null);
              }}
            />
          </div>
          <Expand open={expanded === "time" && !!time}>
            <div className="cell cell--input">
              <input type="time" className="input-plain" value={time ?? ""} onChange={(e) => setTime(e.target.value || null)} aria-label="Time" />
            </div>
          </Expand>
          <SleepWarning conflict={time && sleepCheck ? sleepCheck(date ?? today, time) : null} onMove={(x) => (setDate(x.date), setTime(x.time))} />
        </li>
        <li>
          <button type="button" className="cell" onClick={() => toggleExpand("repeat")}>
            <span className="tile-icon" style={{ background: "var(--gray)" }}><RepeatIcon size={16} /></span>
            <span className="cell__label">Repeat</span>
            <span className="cell__value">{describeRepeat(repeat, date ?? today)}</span>
            <ChevronRight size={18} className="cell__chev" data-open={expanded === "repeat"} />
          </button>
          <Expand open={expanded === "repeat"}>
            <div className="expand__pad">
              <RepeatPicker
                value={repeat}
                anchor={date ?? today}
                onChange={(r) => {
                  setRepeat(r);
                  if (r && !date) setDate(today);
                }}
              />
            </div>
          </Expand>
        </li>
      </ul>

      {!date && !repeat && (
        <>
          <ul className="group">
            <li>
              <div className="cell">
                <span className="tile-icon" style={{ background: "var(--purple)" }}><Ghost size={16} /></span>
                <span className="cell__main">
                  <span className="cell__label">Haunt me</span>
                  <span className="cell__sub">Gets louder the longer it waits</span>
                </span>
                <Switch checked={!!haunt} label="Haunt me" onChange={(on) => setHaunt(on ? { nudge: null } : null)} />
              </div>
            </li>
            {haunt && (
              <li>
                <div className="cell">
                  <span className="tile-icon" style={{ background: "var(--orange)" }}><BellRing size={16} /></span>
                  <span className="cell__label">Nudge me daily</span>
                  <Switch checked={!!haunt.nudge} label="Nudge me daily" onChange={(on) => setHaunt({ nudge: on ? "09:00" : null })} />
                </div>
                {haunt.nudge && (
                  <div className="cell cell--input">
                    <input type="time" className="input-plain" value={haunt.nudge} onChange={(e) => e.target.value && setHaunt({ nudge: e.target.value })} aria-label="Nudge time" />
                  </div>
                )}
              </li>
            )}
          </ul>
          {haunt?.nudge && <p className="footnote footnote--pad">Starts once it's 7 days old.</p>}
        </>
      )}

      <ul className="group">
        <li>
          <button type="button" className="cell" onClick={() => toggleExpand("list")}>
            <ListBadge list={list} size={28} />
            <span className="cell__label">List</span>
            <span className="cell__value">{list?.name ?? "None"}</span>
            <ChevronRight size={18} className="cell__chev" data-open={expanded === "list"} />
          </button>
          <Expand open={expanded === "list"}>
            <div className="option-grid expand__pad">
              <button type="button" className="option option--list" aria-pressed={listId === null} onClick={() => (haptic("selection"), setListId(null), setExpanded(null))}>
                <ListBadge list={null} size={22} />
                <span>None</span>
              </button>
              {lists.map((l) => (
                <button key={l.id} type="button" className="option option--list" aria-pressed={listId === l.id} onClick={() => (haptic("selection"), setListId(l.id), setExpanded(null))}>
                  <ListBadge list={l} size={22} />
                  <span>{l.name}</span>
                </button>
              ))}
            </div>
          </Expand>
        </li>
      </ul>

      <p className="group-title">Subtasks</p>
      <ul className="group">
        <AnimatePresence initial={false}>
          {subtasks.map((s, i) => (
            <motion.li key={i} className="cell cell--input" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
              <span className="sub-dot" />
              <input
                className="input-plain"
                value={s}
                autoFocus={!s}
                onChange={(e) => setSubtasks((list) => list.map((x, j) => (j === i ? e.target.value : x)))}
                placeholder="Subtask"
                aria-label={`Subtask ${i + 1}`}
              />
              <button type="button" className="icon-btn" aria-label="Remove subtask" onClick={() => setSubtasks((list) => list.filter((_, j) => j !== i))}>
                <X size={16} />
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
        <li>
          <button type="button" className="cell tint" onClick={() => (haptic("light"), setSubtasks((l) => [...l, ""]))}>
            <Plus size={18} /> <span className="cell__label tint">Add subtask</span>
          </button>
        </li>
      </ul>

      <p className="group-title">Notes</p>
      <ul className="group">
        {linked.map((n) => (
          <li key={n.id}>
            <button type="button" className="cell" onClick={() => (haptic("light"), onOpenNote(n.id))}>
              <span className="tile-icon" style={{ background: "var(--yellow)" }}><NotebookText size={16} /></span>
              <span className="cell__label ellipsis">{n.title}</span>
              <ChevronRight size={18} className="cell__chev" />
            </button>
            {n.body.trim() && (
              <div className="expand__pad">
                <NoteBody note={n} onToggle={(line) => onToggleNoteLine(n.id, line)} />
              </div>
            )}
          </li>
        ))}
        <li>
          <button type="button" className="cell tint" onClick={() => (haptic("light"), setPicking(true))}>
            <Plus size={18} /> <span className="cell__label tint">{linked.length ? "Link or unlink notes" : "Link a note"}</span>
          </button>
        </li>
      </ul>


      {task && (
        <ul className="group">
          <li>
            <button
              type="button"
              className="cell cell--center tone-red"
              onClick={() => {
                if (!confirmDelete) {
                  haptic("selection");
                  setConfirmDelete(true);
                  return;
                }
                haptic("heavy");
                onDelete(task.id);
                onClose();
              }}
            >
              {confirmDelete ? "Tap again to delete" : "Delete Task"}
            </button>
          </li>
        </ul>
      )}
    </Sheet>
    <NotePicker
      open={picking}
      notes={notes}
      selected={noteIds}
      newTitle={title}
      onChange={setNoteIds}
      onNew={(t) => {
        const id = onCreateNote(t);
        if (id) onOpenNote(id);
        return id;
      }}
      onClose={() => setPicking(false)}
    />
    </>
  );
}
