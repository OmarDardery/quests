import { ArrowUp, Bell, CalendarDays, Repeat as RepeatIcon, SlidersHorizontal, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ReactElement, useEffect, useMemo, useRef, useState } from "react";
import { addDays } from "../engine/dates";
import { parseQuick } from "../engine/quickParse";
import { describeRepeat } from "../engine/schedule";
import { dayLabel, nextMonday, nextSaturday } from "../lib/format";
import { haptic } from "../lib/haptics";
import { Repeat, TaskList, UpsertTaskPayload } from "../types/quests";
import { ListBadge } from "./icons";
import { RepeatPicker } from "./RepeatPicker";
import { Sheet } from "./Sheet";
import { SleepConflict, SleepWarning } from "./SleepWarning";

export interface AddDefaults {
  date: string | null;
  listId: string | null;
}

interface Props {
  open: boolean;
  defaults: AddDefaults;
  lists: TaskList[];
  today: string;
  onClose: () => void;
  onAdd: (p: UpsertTaskPayload) => boolean;
  onMore: (p: UpsertTaskPayload) => void;
  onBrainDump: () => void;
  sleepCheck?: (date: string, time: string) => SleepConflict | null;
}

type Panel = "date" | "time" | "repeat" | "list" | null;
interface Overrides {
  date?: string | null;
  time?: string | null;
  repeat?: Repeat | null;
  listId?: string | null;
}

const QUICK_TIMES = ["08:00", "12:00", "18:00", "21:00"];

export function QuickAdd({ open, defaults, lists, today, onClose, onAdd, onMore, onBrainDump, sleepCheck }: Props) {
  const [text, setText] = useState("");
  const [over, setOver] = useState<Overrides>({});
  const [panel, setPanel] = useState<Panel>(null);
  const [added, setAdded] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setText("");
    setOver({});
    setPanel(null);
    setAdded(null);
    const id = window.setTimeout(() => input.current?.focus(), 280);
    return () => window.clearTimeout(id);
  }, [open]);

  const parsed = useMemo(() => parseQuick(text, today, lists), [text, today, lists]);
  const pick = <K extends keyof Overrides>(k: K, fromParse: Overrides[K], fallback: Overrides[K]) =>
    (k in over ? over[k] : fromParse ?? fallback) as NonNullable<Overrides[K]> | null;
  const repeat = pick("repeat", parsed.repeat, null);
  const date = pick("date", parsed.date, repeat ? today : defaults.date);
  const time = pick("time", parsed.time, null);
  const listId = pick("listId", parsed.listId, defaults.listId);
  const list = lists.find((l) => l.id === listId) ?? null;

  const payload = (): UpsertTaskPayload => ({
    id: null,
    title: parsed.title,
    notes: "",
    listId,
    date: repeat ? date ?? today : date,
    time,
    repeat,
    subtasks: [],
  });

  const submit = () => {
    if (!text.trim()) return;
    if (onAdd(payload())) {
      haptic("success");
      setAdded(parsed.title);
      setText("");
      setOver({});
      setPanel(null);
      input.current?.focus();
    }
  };

  const set = (o: Overrides) => {
    haptic("selection");
    setOver((cur) => ({ ...cur, ...o }));
  };
  const toggle = (p: Panel) => {
    haptic("selection");
    setPanel((cur) => (cur === p ? null : p));
  };

  const chips: { id: Exclude<Panel, null>; icon: ReactElement; label: string; on: boolean }[] = [
    { id: "date", icon: <CalendarDays size={15} />, label: date ? dayLabel(date, today) : "Date", on: !!date },
    { id: "time", icon: <Bell size={15} />, label: time ?? "Time", on: !!time },
    { id: "repeat", icon: <RepeatIcon size={15} />, label: repeat ? describeRepeat(repeat, date ?? today) : "Repeat", on: !!repeat },
    { id: "list", icon: <ListBadge list={list} size={16} />, label: list?.name ?? "List", on: !!list },
  ];

  return (
    <Sheet open={open} onClose={onClose} label="New task">
      <form
        className="qa"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="qa__row">
          <input
            ref={input}
            className="qa__input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="New task"
            aria-label="New task"
            enterKeyHint="done"
            autoComplete="off"
          />
          <motion.button
            type="submit"
            className="qa__send"
            aria-label="Add task"
            disabled={!text.trim()}
            whileTap={{ scale: 0.86 }}
            animate={{ scale: text.trim() ? 1 : 0.9, opacity: text.trim() ? 1 : 0.35 }}
          >
            <ArrowUp size={20} strokeWidth={2.6} />
          </motion.button>
        </div>
        <SleepWarning conflict={time && sleepCheck ? sleepCheck(date ?? today, time) : null} onMove={(s) => set({ date: s.date, time: s.time })} />
        <p className="qa__hint">
          {added && !text ? (
            <motion.span key={added} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="tone-green">
              Added “{added}”. Keep typing to add another.
            </motion.span>
          ) : (
            "Try “Laundry every sat at 10am #chores”"
          )}
        </p>

        <div className="chips" role="toolbar" aria-label="Task options">
          {chips.map((c) => (
            <motion.button
              key={c.id}
              type="button"
              className="chip"
              data-on={c.on}
              aria-expanded={panel === c.id}
              whileTap={{ scale: 0.94 }}
              onClick={() => toggle(c.id)}
            >
              {c.icon}
              <span>{c.label}</span>
            </motion.button>
          ))}
        </div>

        <AnimatePresence initial={false} mode="wait">
          {panel && (
            <motion.div
              key={panel}
              className="qa__panel"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 40 }}
            >
              {panel === "date" && (
                <div className="option-grid">
                  {[
                    ["Today", today],
                    ["Tomorrow", addDays(today, 1)],
                    ["This weekend", nextSaturday(addDays(today, -1))],
                    ["Next week", nextMonday(today)],
                  ].map(([label, d]) => (
                    <button key={label} type="button" className="option" aria-pressed={date === d} onClick={() => (set({ date: d }), setPanel(null))}>
                      <span>{label}</span>
                      <small>{dayLabel(d, today)}</small>
                    </button>
                  ))}
                  <label className="option option--input">
                    <span>Pick a date</span>
                    <input type="date" value={date ?? ""} min={repeat ? undefined : undefined} onChange={(e) => e.target.value && set({ date: e.target.value })} />
                  </label>
                  {!repeat && (
                    <button type="button" className="option" aria-pressed={date === null} onClick={() => (set({ date: null }), setPanel(null))}>
                      <span>No date</span>
                      <small>Someday</small>
                    </button>
                  )}
                </div>
              )}
              {panel === "time" && (
                <div className="option-grid">
                  {QUICK_TIMES.map((t) => (
                    <button key={t} type="button" className="option" aria-pressed={time === t} onClick={() => (set({ time: t }), setPanel(null))}>
                      <span>{t}</span>
                    </button>
                  ))}
                  <label className="option option--input">
                    <span>Other</span>
                    <input type="time" value={time ?? ""} onChange={(e) => set({ time: e.target.value || null })} />
                  </label>
                  <button type="button" className="option" aria-pressed={time === null} onClick={() => (set({ time: null }), setPanel(null))}>
                    <span>No time</span>
                  </button>
                </div>
              )}
              {panel === "repeat" && <RepeatPicker value={repeat} anchor={date ?? today} onChange={(r) => set({ repeat: r, ...(r && !date ? { date: today } : {}) })} />}
              {panel === "list" && (
                <div className="option-grid">
                  <button type="button" className="option option--list" aria-pressed={listId === null} onClick={() => (set({ listId: null }), setPanel(null))}>
                    <ListBadge list={null} size={22} />
                    <span>None</span>
                  </button>
                  {lists.map((l) => (
                    <button key={l.id} type="button" className="option option--list" aria-pressed={listId === l.id} onClick={() => (set({ listId: l.id }), setPanel(null))}>
                      <ListBadge list={l} size={22} />
                      <span>{l.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="qa__foot">
          <button type="button" className="link" onClick={() => onMore({ ...payload(), title: parsed.title || text })}>
            <SlidersHorizontal size={15} /> More details
          </button>
          <button type="button" className="link" onClick={onBrainDump}>
            <Sparkles size={15} /> Brain dump with AI
          </button>
        </div>
      </form>
    </Sheet>
  );
}
