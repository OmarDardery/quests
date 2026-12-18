import { Check, Minus, Plus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { describeRepeat } from "../engine/schedule";
import { haptic } from "../lib/haptics";
import { Repeat, RepeatUnit } from "../types/quests";

const PRESETS: { label: string; value: Repeat | null }[] = [
  { label: "Never", value: null },
  { label: "Daily", value: { every: 1, unit: "day", weekdays: [] } },
  { label: "Weekdays", value: { every: 1, unit: "week", weekdays: [0, 1, 2, 3, 4] } },
  { label: "Weekends", value: { every: 1, unit: "week", weekdays: [5, 6] } },
  { label: "Weekly", value: { every: 1, unit: "week", weekdays: [] } },
  { label: "Every 2 weeks", value: { every: 2, unit: "week", weekdays: [] } },
  { label: "Monthly", value: { every: 1, unit: "month", weekdays: [] } },
  { label: "Yearly", value: { every: 1, unit: "year", weekdays: [] } },
];
const UNITS: { unit: RepeatUnit; one: string; many: string }[] = [
  { unit: "day", one: "Day", many: "Days" },
  { unit: "week", one: "Week", many: "Weeks" },
  { unit: "month", one: "Month", many: "Months" },
  { unit: "year", one: "Year", many: "Years" },
];
const WD = ["M", "T", "W", "T", "F", "S", "S"];
const WD_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const same = (a: Repeat | null, b: Repeat | null) =>
  a === b || (!!a && !!b && a.every === b.every && a.unit === b.unit && a.weekdays.join() === b.weekdays.join());

export function RepeatPicker({ value, anchor, onChange }: { value: Repeat | null; anchor: string; onChange: (r: Repeat | null) => void }) {
  const preset = PRESETS.findIndex((p) => same(p.value, value));
  const [custom, setCustom] = useState(preset < 0);
  const r: Repeat = value ?? { every: 1, unit: "week", weekdays: [] };
  const set = (next: Repeat | null) => {
    haptic("selection");
    onChange(next);
  };

  return (
    <div className="stack-sm">
      <ul className="group">
        {PRESETS.map((p, i) => (
          <li key={p.label}>
            <button type="button" className="cell" onClick={() => (setCustom(false), set(p.value))}>
              <span className="cell__label">{p.label}</span>
              {!custom && preset === i && <Check size={18} className="tint" strokeWidth={2.6} />}
            </button>
          </li>
        ))}
        <li>
          <button type="button" className="cell" onClick={() => (setCustom(true), set(value ?? r))}>
            <span className="cell__label">Custom</span>
            {custom && <Check size={18} className="tint" strokeWidth={2.6} />}
          </button>
        </li>
      </ul>

      <AnimatePresence initial={false}>
        {custom && (
          <motion.div
            className="group custom-repeat"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 38 }}
          >
            <div className="cell">
              <span className="cell__label">Every</span>
              <div className="stepper">
                <button type="button" aria-label="Fewer" disabled={r.every <= 1} onClick={() => set({ ...r, every: r.every - 1 })}>
                  <Minus size={16} />
                </button>
                <span className="stepper__value">{r.every}</span>
                <button type="button" aria-label="More" disabled={r.every >= 99} onClick={() => set({ ...r, every: r.every + 1 })}>
                  <Plus size={16} />
                </button>
              </div>
            </div>
            <div className="cell">
              <div className="segmented" role="tablist">
                {UNITS.map((u) => (
                  <button key={u.unit} type="button" role="tab" aria-selected={r.unit === u.unit} onClick={() => set({ ...r, unit: u.unit, weekdays: u.unit === "week" ? r.weekdays : [] })}>
                    {r.every === 1 ? u.one : u.many}
                    {r.unit === u.unit && <motion.span layoutId="seg-pill-repeat" className="segmented__pill" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                  </button>
                ))}
              </div>
            </div>
            {r.unit === "week" && (
              <div className="cell weekday-row">
                {WD.map((d, i) => {
                  const on = r.weekdays.includes(i);
                  return (
                    <motion.button
                      key={i}
                      type="button"
                      className="weekday"
                      aria-pressed={on}
                      aria-label={WD_LONG[i]}
                      whileTap={{ scale: 0.88 }}
                      onClick={() => set({ ...r, weekdays: on ? r.weekdays.filter((x) => x !== i) : [...r.weekdays, i].sort() })}
                    >
                      {d}
                    </motion.button>
                  );
                })}
              </div>
            )}
            <p className="cell cell--note">{describeRepeat(r, anchor)}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
