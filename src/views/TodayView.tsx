import { Brain, ChevronDown, MessageSquareText, Moon, Sun, Sunrise, Sunset } from "lucide-react";
import { useState } from "react";
import { QuickAdd } from "../components/QuickAdd";
import { TaskCard } from "../components/TaskCard";
import { TodayHeader } from "../components/TodayHeader";
import { actions, daysBetween, isDone, overdue, todayPool, weeklyTasks } from "../engine";
import { Slot, Task } from "../types/quests";
import { ViewCtx } from "./shared";

const SLOTS: { id: Slot; label: string; Icon: typeof Sun }[] = [
  { id: "morning", label: "Morning", Icon: Sunrise },
  { id: "afternoon", label: "Afternoon", Icon: Sun },
  { id: "evening", label: "Evening", Icon: Sunset },
  { id: "anytime", label: "Anytime", Icon: Moon },
];

export function TodayView(ctx: ViewCtx) {
  const { app, taskHandlers, today } = ctx;
  const state = app.state!;
  const progress = app.progress!;
  const now = app.now;
  const [showDone, setShowDone] = useState(false);

  const pool = todayPool(state, now);
  const doneToday = (t: Task) => isDone(t) && (t.kind !== "todo" || t.completedDay === today);
  const pending = pool.filter((t) => !doneToday(t));
  const done = pool.filter(doneToday);
  const late = overdue(state, now);
  const weekly = weeklyTasks(state);
  const projects = new Map(state.projects.map((p) => [p.id, p]));

  const card = (t: Task, extra: Partial<Parameters<typeof TaskCard>[0]> = {}) => (
    <TaskCard key={t.id} task={t} done={isDone(t)} project={t.projectId ? projects.get(t.projectId) : undefined} {...taskHandlers} {...extra} />
  );

  const hasRoutines = state.tasks.some((t) => t.kind === "routine");

  return (
    <>
      <header className="page-head">
        <h1>Today</h1>
        {state.profile.name && <span className="label">Hi, {state.profile.name}</span>}
      </header>

      <TodayHeader state={state} progress={progress} now={now} />

      <QuickAdd
        onAdd={(title, mode) =>
          !!app.act((s, n) => actions.quickAdd(s, n, title, mode), { toast: mode === "today" ? "Added to today" : "Added as a daily routine" })
        }
      />

      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn btn--sm" style={{ flex: 1 }} onClick={() => ctx.openAi({ mode: "dump" })}>
          <Brain size={15} /> Brain dump with AI
        </button>
        <button type="button" className="btn btn--sm" style={{ flex: 1 }} onClick={() => ctx.openAi({ mode: "debrief" })}>
          <MessageSquareText size={15} /> Day review
        </button>
      </div>

      {late.length > 0 && (
        <section className="stack" aria-label="Overdue">
          <div className="sec">
            <span className="sec__title tone-warning">Overdue · {late.length}</span>
            <span className="label">Not counted today</span>
          </div>
          {late.map((t) => {
            const d = daysBetween(t.dueDate!, today);
            return card(t, { dateLabel: d === 1 ? "Yesterday" : `${d} days late`, dateTone: "warning" });
          })}
        </section>
      )}

      {pool.length === 0 && late.length === 0 && (
        <div className="empty">
          <h3>{hasRoutines ? "Nothing due today" : "No tasks yet"}</h3>
          <p>
            {hasRoutines
              ? "Nothing is scheduled today, so your streak is safe. Add a task above if you want one."
              : "Add a task or routine above, or use Brain dump to turn a messy list into tasks."}
          </p>
        </div>
      )}

      {SLOTS.map(({ id, label, Icon }) => {
        const items = pending.filter((t) => t.slot === id);
        if (!items.length) return null;
        return (
          <section key={id} className="stack" aria-label={label}>
            <div className="sec">
              <span className="sec__title">
                <Icon size={14} aria-hidden /> {label} · {items.length}
              </span>
            </div>
            {items.map((t) => card(t))}
          </section>
        );
      })}

      {pending.length === 0 && pool.length > 0 && (
        <div className="empty empty--ok">
          <h3>All done</h3>
          <p>Everything due today is finished. Your streak goes up at reset.</p>
        </div>
      )}

      {weekly.length > 0 && (
        <section className="stack" aria-label="This week">
          <div className="sec">
            <span className="sec__title">This week · {weekly.filter((t) => isDone(t)).length}/{weekly.length}</span>
            <span className="label">Not counted daily</span>
          </div>
          {weekly.map((t) => card(t))}
        </section>
      )}

      {done.length > 0 && (
        <>
          <button type="button" className="done-toggle" onClick={() => setShowDone((v) => !v)} aria-expanded={showDone}>
            Done today · {done.length} <ChevronDown size={15} style={{ transform: showDone ? "rotate(180deg)" : undefined }} />
          </button>
          {showDone && <div className="stack">{done.map((t) => card(t))}</div>}
        </>
      )}
    </>
  );
}
