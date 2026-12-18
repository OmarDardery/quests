import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { TaskCard } from "../components/TaskCard";
import { describeRepeat, isDone } from "../engine";
import { Task } from "../types/quests";
import { shortDate, ViewCtx } from "./shared";

export function ProjectsView(ctx: ViewCtx) {
  const { app, taskHandlers } = ctx;
  const state = app.state!;
  const [showDone, setShowDone] = useState<Record<string, boolean>>({});
  const routines = state.tasks.filter((t) => t.kind === "routine");

  const card = (t: Task) => (
    <TaskCard key={t.id} task={t} done={isDone(t)} dateLabel={t.dueDate ? shortDate(t.dueDate) : undefined} {...taskHandlers} />
  );

  return (
    <>
      <header className="page-head">
        <h1>Projects</h1>
        <button type="button" className="btn btn--sm btn--primary" onClick={() => ctx.openProject(null)}>
          <Plus size={15} /> Project
        </button>
      </header>

      {state.projects.length === 0 && (
        <div className="empty">
          <h3>No projects yet</h3>
          <p>Group the tasks for something bigger, like moving house or a trip. Each project shows how far along it is.</p>
        </div>
      )}

      {state.projects.map((p) => {
        const tasks = state.tasks.filter((t) => t.projectId === p.id);
        const open = tasks.filter((t) => !isDone(t));
        const finished = tasks.length - open.length;
        const pct = tasks.length ? Math.round((finished / tasks.length) * 100) : 0;
        return (
          <section key={p.id} className="card project">
            <div className="spread">
              <div style={{ minWidth: 0 }}>
                <h2 className="h3 ellipsis">{p.title}</h2>
                {p.notes && <p className="muted small">{p.notes}</p>}
              </div>
              <button type="button" className="btn btn--icon btn--quiet" onClick={() => ctx.openProject(p)} aria-label={`Edit ${p.title}`}>
                <Pencil size={15} />
              </button>
            </div>
            <div className="spread label">
              <span>
                {finished}/{tasks.length} done
              </span>
              <span>{pct}%</span>
            </div>
            <div className="bar bar--light">
              <i style={{ transform: `scaleX(${pct / 100})` }} />
            </div>
            <div className="stack">{open.map(card)}</div>
            {finished > 0 && (
              <button type="button" className="done-toggle" onClick={() => setShowDone((s) => ({ ...s, [p.id]: !s[p.id] }))} aria-expanded={!!showDone[p.id]}>
                {showDone[p.id] ? "Hide" : "Show"} {finished} done
              </button>
            )}
            {showDone[p.id] && <div className="stack">{tasks.filter((t) => isDone(t)).map(card)}</div>}
            <button type="button" className="btn btn--sm btn--quiet add-row" onClick={() => ctx.openTask(null, { kind: "todo", projectId: p.id, dueDate: null })}>
              <Plus size={14} /> Add task
            </button>
          </section>
        );
      })}

      <section className="stack" aria-label="Routines">
        <div className="sec">
          <span className="sec__title">Routines · {routines.length}</span>
          <button type="button" className="btn btn--sm btn--quiet" onClick={() => ctx.openTask(null, { kind: "routine" })}>
            <Plus size={14} /> Add
          </button>
        </div>
        {routines.length === 0 ? (
          <p className="muted small">Repeating tasks show here with their schedule.</p>
        ) : (
          <div className="list">
            {routines.map((t) => (
              <button key={t.id} type="button" className="list__row" onClick={() => ctx.openTask(t)}>
                <span className="list__label">
                  {t.title}
                  <span className="list__hint">
                    {describeRepeat(t)}
                    {t.slot !== "anytime" ? ` · ${t.slot[0].toUpperCase()}${t.slot.slice(1)}` : ""}
                    {t.reminderTime ? ` · ${t.reminderTime}` : ""}
                  </span>
                </span>
                <Pencil size={14} aria-hidden />
              </button>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
