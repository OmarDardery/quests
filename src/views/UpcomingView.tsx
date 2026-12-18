import { Plus } from "lucide-react";
import { TaskCard } from "../components/TaskCard";
import { addDays, isDone, poolFor, undated } from "../engine";
import { Task } from "../types/quests";
import { shortDate, ViewCtx } from "./shared";

const DAYS_AHEAD = 7;

export function UpcomingView(ctx: ViewCtx) {
  const { app, today, taskHandlers } = ctx;
  const state = app.state!;
  const projects = new Map(state.projects.map((p) => [p.id, p]));
  const card = (t: Task) => (
    <TaskCard key={t.id} task={t} done={false} preview={t.kind === "routine"} project={t.projectId ? projects.get(t.projectId) : undefined} {...taskHandlers} />
  );

  const days = Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i + 1));
  const later = state.tasks
    .filter((t) => t.kind === "todo" && !isDone(t) && t.dueDate !== null && t.dueDate > days[days.length - 1])
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!));
  const noDate = undated(state);

  return (
    <>
      <header className="page-head">
        <h1>Upcoming</h1>
        <button type="button" className="btn btn--sm btn--primary" onClick={() => ctx.openTask(null, { kind: "todo", dueDate: null })}>
          <Plus size={15} /> Task
        </button>
      </header>

      <section className="stack" aria-label="No date">
        <div className="sec">
          <span className="sec__title">No date · {noDate.length}</span>
          <span className="label">Do whenever</span>
        </div>
        {noDate.length ? noDate.map(card) : <p className="muted small">To-dos without a due date wait here until you do them.</p>}
      </section>

      {days.map((day, i) => {
        const items = poolFor(state, day).filter((t) => t.kind !== "todo" || !isDone(t));
        return (
          <section key={day} className="stack" aria-label={day}>
            <div className="sec">
              <span className="sec__title">{i === 0 ? "Tomorrow" : shortDate(day)} · {items.length}</span>
              <button type="button" className="btn btn--sm btn--quiet" onClick={() => ctx.openTask(null, { kind: "todo", dueDate: day })} aria-label={`Add a task on ${shortDate(day)}`}>
                <Plus size={14} /> Add
              </button>
            </div>
            {items.length ? items.map(card) : <p className="muted small">Nothing scheduled.</p>}
          </section>
        );
      })}

      {later.length > 0 && (
        <section className="stack" aria-label="Later">
          <div className="sec">
            <span className="sec__title">Later · {later.length}</span>
          </div>
          {later.map((t) => (
            <TaskCard key={t.id} task={t} done={false} dateLabel={shortDate(t.dueDate!)} project={t.projectId ? projects.get(t.projectId) : undefined} {...taskHandlers} />
          ))}
        </section>
      )}
    </>
  );
}
