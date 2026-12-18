import { ChevronDown, Ellipsis, Plus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ReactNode, useState } from "react";
import { Page } from "../components/Page";
import { TaskRow } from "../components/TaskRow";
import { byTime, isDoneOn, nextOccurrence, occursOn } from "../engine";
import { LIST_COLORS } from "../engine/seed";
import { dayLabel } from "../lib/format";
import { haptic } from "../lib/haptics";
import { Task, TaskList } from "../types/quests";
import { SmartList } from "./ListsView";
import { ViewCtx } from "./shared";

export type ListTarget = { kind: "list"; id: string } | { kind: "smart"; which: SmartList };

const SMART_TITLE: Record<SmartList, string> = { scheduled: "Scheduled", all: "All", repeating: "Repeating" };
const SMART_COLOR: Record<SmartList, string> = { scheduled: "var(--red)", all: "var(--label)", repeating: "var(--purple)" };

/** Order: dated one-offs by date and time, then repeats by next occurrence, then undated. */
function sortKey(t: Task, today: string): string {
  if (t.repeat) return `1${nextOccurrence(t, today) ?? "9999"}${t.time ?? "99"}`;
  if (t.date) return `0${t.date}${t.time ?? "99"}`;
  return `2${t.createdAt}`;
}

export function ListPage(ctx: ViewCtx & { target: ListTarget; onBack: () => void; onEditList: (l: TaskList) => void }) {
  const { app, today, lists, toggle, open, remove, add, target } = ctx;
  const state = app.state!;
  const [showDone, setShowDone] = useState(false);
  const list = target.kind === "list" ? lists.get(target.id) ?? null : null;
  const listOf = (id: string | null) => (id ? lists.get(id) ?? null : null);

  const row = (t: Task, opts: { showList?: boolean } = {}) => {
    const repeatingNotToday = !!t.repeat && !occursOn(t, today);
    const next = t.repeat ? nextOccurrence(t, today) : null;
    return (
      <TaskRow
        key={t.id}
        task={t}
        done={isDoneOn(t, today)}
        today={today}
        list={listOf(t.listId)}
        showList={opts.showList ?? false}
        showDate={!t.repeat}
        overdue={!t.repeat && !!t.date && t.date < today && !t.completedAt}
        preview={repeatingNotToday}
        hint={repeatingNotToday && next ? `Next: ${dayLabel(next, today)}` : undefined}
        onToggle={() => toggle(t)}
        onOpen={() => open(t)}
        onDelete={() => remove(t)}
      />
    );
  };
  const group = (title: string | null, items: Task[], opts?: { showList?: boolean }): ReactNode =>
    items.length > 0 && (
      <div key={title ?? "g"}>
        {title && <p className="group-title">{title}</p>}
        <ul className="group">
          <AnimatePresence initial={false}>{items.map((t) => row(t, opts))}</AnimatePresence>
        </ul>
      </div>
    );

  const isOpen = (t: Task) => (t.repeat ? true : !t.completedAt);
  let body: ReactNode;
  let done: Task[] = [];
  let title = "";
  let color = "var(--tint)";

  if (target.kind === "list") {
    title = list?.name ?? "List";
    color = list ? LIST_COLORS[list.color] : color;
    const mine = state.tasks.filter((t) => t.listId === target.id);
    const openItems = mine.filter(isOpen).sort((a, b) => sortKey(a, today).localeCompare(sortKey(b, today)));
    done = mine.filter((t) => !t.repeat && t.completedAt);
    body = openItems.length ? group(null, openItems) : <p className="footnote footnote--pad">No tasks yet.</p>;
  } else if (target.which === "scheduled") {
    title = SMART_TITLE.scheduled;
    color = SMART_COLOR.scheduled;
    const dated = state.tasks.filter((t) => !t.repeat && !t.completedAt && t.date).sort((a, b) => sortKey(a, today).localeCompare(sortKey(b, today)));
    const byDay = new Map<string, Task[]>();
    dated.forEach((t) => byDay.set(t.date!, [...(byDay.get(t.date!) ?? []), t]));
    body = byDay.size ? [...byDay].map(([d, items]) => group(dayLabel(d, today), items.sort(byTime), { showList: true })) : <p className="footnote footnote--pad">Nothing scheduled.</p>;
  } else {
    const which = target.which;
    title = SMART_TITLE[which];
    color = SMART_COLOR[which];
    const pick = (t: Task) => (which === "repeating" ? !!t.repeat : isOpen(t));
    const sections = [...state.lists.map((l) => ({ title: l.name, id: l.id as string | null })), { title: "No list", id: null }];
    const groups = sections
      .map((s) => group(s.title, state.tasks.filter((t) => t.listId === s.id && pick(t)).sort((a, b) => sortKey(a, today).localeCompare(sortKey(b, today)))))
      .filter(Boolean);
    body = groups.length ? groups : <p className="footnote footnote--pad">Nothing here yet.</p>;
  }

  return (
    <Page
      title={title}
      titleColor={color}
      back="Lists"
      onBack={ctx.onBack}
      right={
        list && (
          <button type="button" className="icon-btn icon-btn--fill" aria-label="List info" onClick={() => (haptic("light"), ctx.onEditList(list))}>
            <Ellipsis size={20} />
          </button>
        )
      }
    >
      {body}
      {target.kind === "list" && (
        <button type="button" className="add-list" style={{ color }} onClick={() => add({ date: null, listId: target.id })}>
          <Plus size={18} /> New Task
        </button>
      )}
      {done.length > 0 && (
        <>
          <button type="button" className="disclosure" aria-expanded={showDone} onClick={() => (haptic("selection"), setShowDone((v) => !v))}>
            <span>Completed · {done.length}</span>
            <motion.span animate={{ rotate: showDone ? 180 : 0 }}>
              <ChevronDown size={18} />
            </motion.span>
          </button>
          {showDone && (
            <ul className="group">
              <AnimatePresence initial={false}>{done.map((t) => row(t))}</AnimatePresence>
            </ul>
          )}
        </>
      )}
    </Page>
  );
}
