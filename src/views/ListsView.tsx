import { CalendarClock, ChevronRight, CircleCheckBig, Inbox, Plus, Repeat } from "lucide-react";
import { motion } from "motion/react";
import { ListBadge } from "../components/icons";
import { isDoneOn, poolFor } from "../engine";
import { haptic } from "../lib/haptics";
import { ViewCtx } from "./shared";

export type SmartList = "scheduled" | "all" | "repeating";

export function ListsView(ctx: ViewCtx & { onOpenList: (id: string) => void; onOpenSmart: (s: SmartList) => void; onToday: () => void; onNewList: () => void }) {
  const state = ctx.app.state!;
  const todayOpen = poolFor(state, ctx.today).filter((t) => !isDoneOn(t, ctx.today)).length;
  const scheduled = state.tasks.filter((t) => !t.repeat && !t.completedAt && t.date !== null).length;
  const all = state.tasks.filter((t) => t.repeat || !t.completedAt).length;
  const repeating = state.tasks.filter((t) => t.repeat).length;
  const tiles = [
    { key: "today", label: "Today", n: todayOpen, color: "var(--blue)", Icon: CircleCheckBig, go: ctx.onToday },
    { key: "scheduled", label: "Scheduled", n: scheduled, color: "var(--red)", Icon: CalendarClock, go: () => ctx.onOpenSmart("scheduled") },
    { key: "all", label: "All", n: all, color: "var(--gray-dark)", Icon: Inbox, go: () => ctx.onOpenSmart("all") },
    { key: "repeating", label: "Repeating", n: repeating, color: "var(--purple)", Icon: Repeat, go: () => ctx.onOpenSmart("repeating") },
  ];

  return (
    <>
      <div className="page-top" />
      <h1 className="large-title">Lists</h1>
      <div className="tiles">
        {tiles.map(({ key, label, n, color, Icon, go }) => (
          <motion.button key={key} type="button" className="tile" whileTap={{ scale: 0.96 }} onClick={() => (haptic("light"), go())}>
            <span className="tile__top">
              <span className="tile-icon tile-icon--lg" style={{ background: color }}>
                <Icon size={18} />
              </span>
              <span className="tile__n">{n}</span>
            </span>
            <span className="tile__label">{label}</span>
          </motion.button>
        ))}
      </div>

      <p className="group-title group-title--lg">My Lists</p>
      {state.lists.length > 0 ? (
        <ul className="group">
          {state.lists.map((l) => {
            const n = state.tasks.filter((t) => t.listId === l.id && (t.repeat || !t.completedAt)).length;
            return (
              <li key={l.id}>
                <button type="button" className="cell cell--list" onClick={() => (haptic("light"), ctx.onOpenList(l.id))}>
                  <ListBadge list={l} size={30} />
                  <span className="cell__label">{l.name}</span>
                  <span className="cell__value">{n}</span>
                  <ChevronRight size={18} className="cell__chev" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="footnote footnote--pad">Lists group your tasks: Chores, Study, Work, anything.</p>
      )}
      <button type="button" className="add-list" onClick={() => (haptic("light"), ctx.onNewList())}>
        <Plus size={18} /> Add List
      </button>
    </>
  );
}
