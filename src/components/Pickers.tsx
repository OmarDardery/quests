import { KeyboardEvent, ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { haptic } from "../lib/haptics";
import { hourItems, joinTime, minuteItems, splitTime, WheelItem } from "../lib/timeWheel";
import { Sheet } from "./Sheet";

const ROW = 40;
const VISIBLE = 5;

/** One scroll wheel: snaps to a row, ticks on each step, arrow keys move it. */
function Wheel<T>({ items, value, onChange, label }: { items: WheelItem<T>[]; value: T; onChange: (v: T) => void; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const index = Math.max(0, items.findIndex((i) => i.value === value));
  const [shown, setShown] = useState(index);
  const settle = useRef<number | undefined>(undefined);

  // Follow the value (first open, a quick pick) unless the wheel is already there.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (Math.round(el.scrollTop / ROW) === index) return;
    const first = el.dataset.ready !== "1";
    el.dataset.ready = "1";
    el.scrollTo({ top: index * ROW, behavior: first ? "auto" : "smooth" });
    setShown(index);
  }, [index]);

  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    const i = Math.min(items.length - 1, Math.max(0, Math.round(el.scrollTop / ROW)));
    if (i !== shown) {
      setShown(i);
      haptic("selection");
    }
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => items[i] && items[i].value !== value && onChange(items[i].value), 120);
  };

  const step = (d: number) => {
    const i = Math.min(items.length - 1, Math.max(0, index + d));
    if (i === index) return;
    haptic("selection");
    onChange(items[i].value);
  };
  const onKey = (e: KeyboardEvent) => {
    const d = { ArrowUp: -1, ArrowDown: 1, PageUp: -3, PageDown: 3 }[e.key];
    if (d) (e.preventDefault(), step(d));
  };

  return (
    <div
      ref={ref}
      className="wheel"
      style={{ height: ROW * VISIBLE, paddingBlock: ROW * ((VISIBLE - 1) / 2) }}
      onScroll={onScroll}
      onKeyDown={onKey}
      tabIndex={0}
      role="spinbutton"
      aria-label={label}
      aria-valuenow={index}
      aria-valuemin={0}
      aria-valuemax={items.length - 1}
      aria-valuetext={items[index]?.label}
    >
      {items.map((it, i) => (
        <div
          key={String(it.value)}
          className="wheel__item"
          data-on={i === shown || undefined}
          style={{ height: ROW }}
          onClick={() => i !== index && (haptic("selection"), onChange(it.value))}
        >
          {it.label}
        </div>
      ))}
    </div>
  );
}

/** The shared bottom sheet: quick picks above one or two wheels, Done to keep. */
function WheelSheet({ open, title, onClose, onDone, chips, footer, children }: {
  open: boolean; title: string; onClose: () => void; onDone: () => void; chips?: ReactNode; footer?: ReactNode; children: ReactNode;
}) {
  return createPortal(
    <Sheet
      open={open}
      onClose={onClose}
      label={title}
      header={{
        left: <button type="button" className="link" onClick={onClose}>Cancel</button>,
        title,
        right: <button type="button" className="link link--bold" onClick={() => (haptic("success"), onDone())}>Done</button>,
      }}
    >
      {chips && <div className="wheel-chips">{chips}</div>}
      <div className="wheels">
        <div className="wheels__band" style={{ height: ROW }} aria-hidden />
        {children}
      </div>
      {footer && <div className="wheel-foot">{footer}</div>}
    </Sheet>,
    document.body
  );
}

function Chip({ on, label, onTap }: { on?: boolean; label: string; onTap: () => void }) {
  return (
    <button type="button" className="wheel-chip" aria-pressed={!!on} onClick={() => (haptic("selection"), onTap())}>
      {label}
    </button>
  );
}

interface TimePillProps {
  value: string | null;
  onChange: (v: string | null) => void;
  /** Sheet title and accessible name. */
  label: string;
  /** Shown when there's no value. */
  empty?: string;
  /** Offer a way to clear it in the sheet, labelled [clearLabel]. */
  clearable?: boolean;
  clearLabel?: string;
  /** Up to four quick picks ("HH:MM"). */
  quick?: string[];
  /** Where the wheels start when there's no value. */
  start?: string;
}

/** A time as a pill; tap for the wheel sheet. Every time in Quests uses this. */
export function TimePill({ value, onChange, label, empty = "Set", clearable, clearLabel = "No time", quick = [], start = "09:00" }: TimePillProps) {
  const [open, setOpen] = useState(false);
  const [h, setH] = useState(0);
  const [m, setM] = useState(0);
  const show = () => {
    const [hh, mm] = splitTime(value, start);
    setH(hh);
    setM(mm);
    haptic("light");
    setOpen(true);
  };
  const pick = (t: string) => {
    const [hh, mm] = splitTime(t);
    setH(hh);
    setM(mm);
  };
  const cur = joinTime(h, m);
  return (
    <>
      <button type="button" className="pick-pill" data-empty={!value || undefined} aria-label={`${label}: ${value ?? empty}`} onClick={(e) => (e.stopPropagation(), show())}>
        {value ?? empty}
      </button>
      <WheelSheet
        open={open}
        title={label}
        onClose={() => setOpen(false)}
        onDone={() => (onChange(cur), setOpen(false))}
        chips={quick.length > 0 && quick.slice(0, 4).map((q) => <Chip key={q} label={q} on={q === cur} onTap={() => pick(q)} />)}
        footer={clearable && value && (
          <button type="button" className="link tone-red" onClick={() => (haptic("light"), onChange(null), setOpen(false))}>{clearLabel}</button>
        )}
      >
        <Wheel items={hourItems()} value={h} onChange={setH} label="Hour" />
        <span className="wheels__colon" aria-hidden>:</span>
        <Wheel items={minuteItems(m)} value={m} onChange={setM} label="Minute" />
      </WheelSheet>
    </>
  );
}

interface ValuePillProps<T> {
  value: T;
  options: WheelItem<T>[];
  onChange: (v: T) => void;
  label: string;
  /** Values offered as chips above the wheel. */
  quick?: T[];
}

/** A length or count as a pill; tap for a one-wheel sheet with quick picks. */
export function ValuePill<T>({ value, options, onChange, label, quick = [] }: ValuePillProps<T>) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(value);
  const current = options.find((o) => o.value === value);
  return (
    <>
      <button type="button" className="pick-pill" aria-label={`${label}: ${current?.label ?? ""}`} onClick={(e) => (e.stopPropagation(), haptic("light"), setV(value), setOpen(true))}>
        {current?.label ?? "Set"}
      </button>
      <WheelSheet
        open={open}
        title={label}
        onClose={() => setOpen(false)}
        onDone={() => (onChange(v), setOpen(false))}
        chips={quick.length > 0 && quick.slice(0, 4).map((q) => {
          const o = options.find((x) => x.value === q);
          return o && <Chip key={String(q)} label={o.label} on={q === v} onTap={() => setV(q)} />;
        })}
      >
        <Wheel items={options} value={v} onChange={setV} label={label} />
      </WheelSheet>
    </>
  );
}

/** Quick picks that fit each kind of time. */
export const QUICK = {
  wake: ["06:00", "06:30", "07:00", "07:30"],
  bed: ["22:00", "22:30", "23:00", "23:30"],
  morning: ["07:00", "07:30", "08:00", "09:00"],
  evening: ["20:00", "21:00", "21:30", "22:00"],
};

/** "15 min", "1 h", "1 h 30" for a list of minute counts. */
export const minuteOptions = (xs: number[]): WheelItem<number>[] =>
  xs.map((m) => ({ value: m, label: m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60}` : `${m / 60} h` }));

/** End-of-day nudge: hours before the day ends. */
export const EOD_HOURS: WheelItem<number>[] = [1, 2, 3, 4, 5, 6].map((h) => ({ value: h, label: `${h} h before` }));
