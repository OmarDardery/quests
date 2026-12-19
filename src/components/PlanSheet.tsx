import { ArrowRight, Plus } from "lucide-react";
import { useState } from "react";
import { actions, hauntAge, hauntTier, moveTask, parseDay, parseQuick, planTomorrow, setTaskTime } from "../engine";
import { AppModel } from "../hooks/useApp";
import { dayLabel } from "../lib/format";
import { haptic } from "../lib/haptics";
import { Task } from "../types/quests";
import { TimePill } from "./Pickers";
import { Sheet } from "./Sheet";

/** The evening look ahead: what's left, what's on tomorrow, and what has been waiting. */
export function PlanSheet({ open, app, onClose }: { open: boolean; app: AppModel; onClose: () => void }) {
  const [text, setText] = useState("");
  const state = app.state;
  if (!state) return null;
  const today = app.today;
  const plan = planTomorrow(state, app.now);
  const d = parseDay(plan.tomorrow);
  const heading = d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });

  const move = (t: Task, date: string | null) => {
    haptic(date ? "success" : "light");
    app.act((s, now) => moveTask(s, now, t.id, date));
  };
  const add = () => {
    const p = parseQuick(text, today, state.lists);
    if (!p.title.trim()) return;
    const ok = app.act((s, now) =>
      actions.upsertTask(s, now, { id: null, title: p.title, listId: p.listId, date: p.date ?? (p.repeat ? null : plan.tomorrow), time: p.time, repeat: p.repeat, subtasks: [] })
    );
    if (ok) (haptic("light"), setText(""));
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="Plan tomorrow"
      tall
      header={{ title: "Plan tomorrow", right: <button type="button" className="link link--bold" onClick={onClose}>Done</button> }}
    >
      <p className="plan-day">{heading}</p>
      <form className="plan-add" onSubmit={(e) => (e.preventDefault(), add())}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add for tomorrow · “Gym 7am”" aria-label="Add for tomorrow" enterKeyHint="done" />
        <button type="submit" className="icon-btn icon-btn--fill" aria-label="Add" disabled={!text.trim()}><Plus size={18} /></button>
      </form>

      <p className="group-title">Tomorrow</p>
      <ul className="group">
        {plan.planned.length === 0 && <li className="cell"><span className="cell__value">Nothing on tomorrow yet</span></li>}
        {plan.planned.map((t) => (
          <li key={t.id} className="cell">
            <span className="cell__label ellipsis">{t.title}</span>
            <TimePill
              value={t.time}
              empty="Add time"
              clearable
              quick={["08:00", "09:00", "12:00", "18:00"]}
              label={`Time for ${t.title}`}
              onChange={(v) => app.act((s, now) => setTaskTime(s, now, t.id, v))}
            />
          </li>
        ))}
      </ul>

      {plan.leftover.length > 0 && (
        <>
          <p className="group-title">Left from today</p>
          <ul className="group">
            {plan.leftover.map((t) => (
              <li key={t.id} className="cell">
                <span className="cell__main">
                  <span className="cell__label ellipsis">{t.title}</span>
                  <span className={`cell__sub${t.date && t.date < today ? " tone-red" : ""}`}>{t.date ? dayLabel(t.date, today) : ""}</span>
                </span>
                <button type="button" className="btn-small" onClick={() => move(t, null)}>Later</button>
                <button type="button" className="btn-small btn-small--tint" onClick={() => move(t, plan.tomorrow)} aria-label={`Move ${t.title} to tomorrow`}>
                  Tomorrow <ArrowRight size={13} />
                </button>
              </li>
            ))}
          </ul>
          <p className="footnote footnote--pad">Later keeps it with no date. Repeating tasks come back on their own.</p>
        </>
      )}

      {plan.haunting.length > 0 && (
        <>
          <p className="group-title">Haunting</p>
          <ul className="group">
            {plan.haunting.map((t) => {
              const age = hauntAge(t, today);
              return (
                <li key={t.id} className="cell">
                  <span className={`haunt-chip haunt-chip--${hauntTier(age)}`}>{age} d</span>
                  <span className="cell__label ellipsis">{t.title}</span>
                  <button type="button" className="btn-small btn-small--tint" onClick={() => move(t, plan.tomorrow)} aria-label={`Do ${t.title} tomorrow`}>
                    Tomorrow <ArrowRight size={13} />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Sheet>
  );
}
