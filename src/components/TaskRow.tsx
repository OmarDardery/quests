import { Bell, Check as CheckIcon, ListChecks, NotebookText, Repeat, Trash2 } from "lucide-react";
import { motion, useMotionValue, useTransform } from "motion/react";
import { ReactElement, useEffect, useRef, useState } from "react";
import { hauntAge, hauntTier } from "../engine/haunt";
import { describeRepeat } from "../engine/schedule";
import { LIST_COLORS, NO_LIST_COLOR } from "../engine/seed";
import { dayLabel } from "../lib/format";
import { haptic } from "../lib/haptics";
import { Task, TaskList } from "../types/quests";
import { Check } from "./Check";

interface Props {
  task: Task;
  done: boolean;
  today: string;
  list: TaskList | null;
  showList?: boolean;
  showDate?: boolean;
  overdue?: boolean;
  /** A repeat shown on a future day: no check, no swipe-to-complete. */
  preview?: boolean;
  /** Extra leading meta text, e.g. "Next: Monday". */
  hint?: string;
  onToggle: () => void;
  onOpen: () => void;
  onDelete?: () => void;
}

const SWIPE = 84;
const SETTLE_MS = 450;

export function TaskRow({ task: t, done, today, list, showList = true, showDate, overdue, preview, hint, onToggle, onOpen, onDelete }: Props) {
  const color = list ? LIST_COLORS[list.color] : NO_LIST_COLOR;
  // Show the tick at once, move the row a beat later so the animation reads.
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const timer = useRef<number | null>(null);
  useEffect(() => () => void (timer.current && window.clearTimeout(timer.current)), []);
  useEffect(() => {
    setOptimistic(null);
  }, [done]);
  const shown = optimistic ?? done;

  const toggle = () => {
    if (preview) return;
    if (!shown) {
      setOptimistic(true);
      haptic("success");
      timer.current = window.setTimeout(onToggle, SETTLE_MS);
    } else {
      if (timer.current) window.clearTimeout(timer.current);
      haptic("light");
      if (optimistic && !done) setOptimistic(false);
      else onToggle();
    }
  };

  const x = useMotionValue(0);
  const doneOpacity = useTransform(x, [0, SWIPE * 0.5, SWIPE], [0, 0.6, 1]);
  const delOpacity = useTransform(x, [-SWIPE, -SWIPE * 0.5, 0], [1, 0.6, 0]);
  const iconScaleR = useTransform(x, [0, SWIPE], [0.6, 1]);
  const iconScaleL = useTransform(x, [-SWIPE, 0], [1, 0.6]);
  const armed = useRef(0);
  const dragged = useRef(false);

  const repeat = t.repeat ? describeRepeat(t.repeat, t.date) : "";
  const subDone = t.subtasks.filter((c) => c.done).length;
  const meta: ReactElement[] = [];
  if (t.haunt && !t.date && !t.repeat) {
    const age = hauntAge(t, today);
    meta.push(<span key="g" className={`haunt-chip haunt-chip--${hauntTier(age)}`} aria-label={`Haunting for ${age} days`}>{age} d</span>);
  }
  if (hint) meta.push(<span key="h">{hint}</span>);
  if (showDate && t.date && !t.repeat) meta.push(<span key="d" className={overdue ? "tone-red" : undefined}>{dayLabel(t.date, today)}</span>);
  if (t.time) meta.push(<span key="t" className={overdue ? "tone-red" : undefined}><Bell size={11} />{t.time}</span>);
  if (repeat) meta.push(<span key="r"><Repeat size={11} />{repeat}</span>);
  if (t.subtasks.length) meta.push(<span key="s"><ListChecks size={11} />{subDone}/{t.subtasks.length}</span>);
  if (t.noteIds.length) meta.push(<span key="n" aria-label="Has notes"><NotebookText size={11} /></span>);
  if (showList && list) meta.push(<span key="l" className="meta-list"><i style={{ background: color }} />{list.name}</span>);

  return (
    <motion.li
      layout="position"
      className="row-wrap"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, transition: { duration: 0.22 } }}
      transition={{ type: "spring", stiffness: 500, damping: 40 }}
    >
      {!preview && (
        <>
          <motion.div className="swipe swipe--done" style={{ opacity: doneOpacity }} aria-hidden>
            <motion.span style={{ scale: iconScaleR }}><CheckIcon size={20} strokeWidth={3} /></motion.span>
          </motion.div>
          {onDelete && (
            <motion.div className="swipe swipe--delete" style={{ opacity: delOpacity }} aria-hidden>
              <motion.span style={{ scale: iconScaleL }}><Trash2 size={20} /></motion.span>
            </motion.div>
          )}
        </>
      )}
      <motion.div
        className="row"
        data-done={shown}
        style={{ x }}
        drag={preview ? false : "x"}
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: onDelete ? 0.7 : 0.05, right: 0.7 }}
        dragTransition={{ bounceStiffness: 500, bounceDamping: 35 }}
        onDragStart={() => {
          dragged.current = true;
          armed.current = 0;
        }}
        onDrag={(_, info) => {
          const zone = info.offset.x > SWIPE ? 1 : info.offset.x < -SWIPE && onDelete ? -1 : 0;
          if (zone !== armed.current) {
            armed.current = zone;
            if (zone !== 0) haptic("selection");
          }
        }}
        onDragEnd={(_, info) => {
          window.setTimeout(() => (dragged.current = false), 50);
          if (info.offset.x > SWIPE) toggle();
          else if (info.offset.x < -SWIPE && onDelete) {
            haptic("heavy");
            onDelete();
          }
        }}
        onClick={() => {
          if (dragged.current) return;
          haptic("light");
          onOpen();
        }}
      >
        <Check done={shown} color={color} preview={preview} label={shown ? `Mark "${t.title}" not done` : `Mark "${t.title}" done`} onToggle={toggle} />
        <div className="row__body">
          <span className="row__title">{t.title}</span>
          {meta.length > 0 && <span className="row__meta">{meta}</span>}
        </div>
      </motion.div>
    </motion.li>
  );
}
