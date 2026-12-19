import { Plus } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { TaskRow } from "../components/TaskRow";
import { haptic } from "../lib/haptics";
import { addDays, byTime, isDoneOn, poolFor, undated } from "../engine";
import { dayLabel, longDate } from "../lib/format";
import { Task } from "../types/quests";
import { ViewCtx } from "./shared";

const DAYS = 14;

export function UpcomingView(ctx: ViewCtx & { onPlan: () => void }) {
  const { app, today, lists, toggle, open, remove, add } = ctx;
  const state = app.state!;
  const listOf = (id: string | null) => (id ? lists.get(id) ?? null : null);
  const row = (t: Task, day: string | null) => (
    <TaskRow
      key={`${t.id}@${day}`}
      task={t}
      done={false}
      today={today}
      list={listOf(t.listId)}
      preview={!!t.repeat}
      showDate={day === null}
      onToggle={() => toggle(t)}
      onOpen={() => open(t)}
      onDelete={t.repeat ? undefined : () => remove(t)}
    />
  );
  const days = Array.from({ length: DAYS }, (_, i) => addDays(today, i + 1));
  const last = days[days.length - 1];
  const later = state.tasks
    .filter((t) => !t.repeat && !t.completedAt && t.date !== null && t.date > last)
    .sort((a, b) => a.date!.localeCompare(b.date!));
  const noDate = undated(state);

  return (
    <>
      <div className="page-top">
        <span />
        <button type="button" className="btn-small" onClick={() => (haptic("light"), ctx.onPlan())}>
          Plan tomorrow
        </button>
      </div>
      <h1 className="large-title">Upcoming</h1>

      {days.map((day) => {
        const items = poolFor(state, day).filter((t) => !isDoneOn(t, day)).sort(byTime);
        const label = dayLabel(day, today);
        return (
          <section key={day} className="day">
            <div className="day__head">
              <span className="day__label">{label}</span>
              <span className="day__date">{label.length > 9 ? "" : longDate(day).split(", ")[1]}</span>
              <button type="button" className="icon-btn tint" aria-label={`Add a task on ${label}`} onClick={() => add({ date: day, listId: null })}>
                <Plus size={20} />
              </button>
            </div>
            {items.length > 0 ? (
              <ul className="group">
                <AnimatePresence initial={false}>{items.map((t) => row(t, day))}</AnimatePresence>
              </ul>
            ) : (
              <div className="day__empty" />
            )}
          </section>
        );
      })}

      {later.length > 0 && (
        <>
          <p className="group-title">Later</p>
          <ul className="group">
            <AnimatePresence initial={false}>{later.map((t) => row(t, null))}</AnimatePresence>
          </ul>
        </>
      )}

      <p className="group-title">No date</p>
      {noDate.length > 0 ? (
        <ul className="group">
          <AnimatePresence initial={false}>{noDate.map((t) => row(t, null))}</AnimatePresence>
        </ul>
      ) : (
        <p className="footnote footnote--pad">Tasks without a date wait here until you do them.</p>
      )}
    </>
  );
}
