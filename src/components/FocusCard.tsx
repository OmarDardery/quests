import { Check, Pause, Play, Plus, Square, Timer } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { actions } from "../engine";
import { addFocus, pauseFocus, resumeFocus, stopFocus } from "../engine/focus";
import type { AppModel } from "../hooks/useApp";
import { haptic, type Haptic } from "../lib/haptics";

const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** The running focus session on Today: time left, pause or resume, +5 min, done, stop. */
export function FocusCard({ app }: { app: AppModel }) {
  const f = app.state?.focus ?? null;
  const [now, setNow] = useState(() => Date.now());
  const running = !!f?.endsAt;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [running]);
  if (!f) return null;

  const left = f.endsAt === null ? f.pausedLeft ?? 0 : f.endsAt - now;
  const up = f.endsAt !== null && left <= 0;
  const step = (fn: Parameters<AppModel["act"]>[0], kind: Haptic = "light") => {
    haptic(kind);
    app.act(fn);
  };
  const keep = (next: (s: NonNullable<AppModel["state"]>, ms: number) => NonNullable<AppModel["state"]>) =>
    step((s, d) => ({ state: next(s, d.getTime()), events: [] }));

  return (
    <motion.section className={`focus-card${up ? " focus-card--up" : ""}`} layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
      <div className="focus-card__head">
        <Timer size={16} />
        <span>{up ? "Time's up" : f.endsAt === null ? "Paused" : "Focus"}</span>
      </div>
      <div className="focus-card__body">
        <b className="focus-card__title">{f.title}</b>
        <span className="focus-card__time" aria-live="off">{up ? "0:00" : mmss(left)}</span>
      </div>
      <div className="focus-card__actions">
        {!up && (f.endsAt === null
          ? <button type="button" className="btn-small" onClick={() => keep(resumeFocus)}><Play size={15} /> Resume</button>
          : <button type="button" className="btn-small" onClick={() => keep(pauseFocus)}><Pause size={15} /> Pause</button>)}
        <button type="button" className="btn-small" onClick={() => keep((s, ms) => addFocus(s, ms, 5))}><Plus size={15} /> 5 min</button>
        <button
          type="button"
          className="btn-small"
          onClick={() => step((s, d) => (f.stepId ? actions.toggleSubtask(s, d, f.taskId, f.stepId) : actions.completeTask(s, d, f.taskId)), "success")}
        >
          <Check size={15} /> Done
        </button>
        <button type="button" className="btn-small" aria-label="Stop focus" onClick={() => keep((s) => stopFocus(s))}><Square size={14} /></button>
      </div>
    </motion.section>
  );
}
