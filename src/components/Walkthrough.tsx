import { Check, ChevronLeft, Clock, Ghost, Repeat as RepeatIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ReactNode, useState } from "react";
import { LIST_COLORS } from "../engine/seed";
import { haptic } from "../lib/haptics";
import { ListBadge } from "./icons";

interface Props {
  onClose: () => void;
}

function LiveMock() {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string[]>([]);
  const tasks = [
    { t: "Call mum", c: LIST_COLORS.green, l: "Personal", time: "12:30" },
    { t: "Dishes", c: LIST_COLORS.orange, l: "Chores", time: null },
    { t: "Flashcards", c: LIST_COLORS.blue, l: "Study", time: null },
  ];
  const left = tasks.filter((x) => !done.includes(x.t));
  const cur = left[0];
  const tick = (t: string) => setDone((d) => (d.includes(t) ? d.filter((x) => x !== t) : [...d, t]));
  return (
    <div className="mock-phone mock-phone--island">
      <div className="mock-status">
        <span>12:05</span>
        <motion.span layout className="mock-chip" data-done={!cur}>
          {cur ? <Clock size={11} strokeWidth={2.6} /> : <Check size={11} strokeWidth={3} />}
          {cur ? (cur.time ? "24:59" : `${left.length} left`) : "Done"}
        </motion.span>
      </div>
      <div className="mock-island-wrap">
        <motion.div layout className="mock-notif" onClick={() => (haptic("light"), setOpen(true))}>
          <div className="mock-notif__app"><Check size={10} strokeWidth={3} /> Quests</div>
          <b>{cur ? cur.t : "All done"}</b>
          <span>{cur ? [cur.time, cur.l].filter(Boolean).join(" · ") : `${tasks.length} of ${tasks.length} done`}</span>
          <div className="mock-notif__bar">
            {tasks.map((x) => <i key={x.t} style={{ background: x.c, opacity: done.includes(x.t) ? 1 : 0.3 }} />)}
          </div>
          {cur && (
            <div className="mock-notif__actions">
              <button type="button" onClick={(e) => (e.stopPropagation(), haptic("success"), tick(cur.t))}>Done</button>
              <button type="button" onClick={(e) => e.stopPropagation()}>{cur.time ? "Snooze" : "Next"}</button>
              <button type="button" onClick={(e) => e.stopPropagation()}>Add</button>
            </div>
          )}
        </motion.div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            className="mock-island mock-island--open mock-sheet"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
          >
            <div className="mock-panel">
              <div className="mock-panel__head">
                <div>
                  <b>{left.length ? `${left.length} left today` : "All done"}</b>
                  <span>{tasks.length - left.length} of {tasks.length} done</span>
                </div>
                <button type="button" aria-label="Close" onClick={() => (haptic("light"), setOpen(false))}>⌄</button>
              </div>
              {tasks.map((x) => {
                const d = done.includes(x.t);
                return (
                  <button type="button" key={x.t} className="mock-task" data-done={d} onClick={() => (haptic(d ? "selection" : "success"), tick(x.t))}>
                    <i style={{ borderColor: x.c }}>{d && <Check size={11} strokeWidth={3.5} />}</i>
                    <span>{x.t}<small>{x.time ? `${x.time} · ` : ""}{x.l}</small></span>
                  </button>
                );
              })}
              <div className="mock-add">Add a task for today</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <p className="mock-caption">{open ? "Tick a task off" : "Tap Done, or tap the card"}</p>
    </div>
  );
}

function QuickAddMock() {
  return (
    <div className="mock-qa">
      <div className="mock-qa__input">Laundry every sat at 10am #chores</div>
      <div className="chips">
        <span className="chip" data-on="true"><RepeatIcon size={14} /> Weekly on Sat</span>
        <span className="chip" data-on="true"><Clock size={14} /> 10:00</span>
        <span className="chip" data-on="true"><ListBadge list={{ color: "orange", icon: "home" }} size={16} /> Chores</span>
      </div>
    </div>
  );
}

function DayMock() {
  // A slice of the dial: sleep, a task mark, now.
  return (
    <div className="mock-day">
      <svg viewBox="0 0 200 110" width="220" aria-hidden>
        <path d="M20 100 A80 80 0 0 1 180 100" className="mock-day__track" />
        <path d="M20 100 A80 80 0 0 1 43 43" className="mock-day__sleep" />
        <circle cx="100" cy="20" r="6" className="mock-day__mark" />
        <line x1="140" y1="32" x2="128" y2="50" className="mock-day__now" />
      </svg>
      <div className="mock-day__row">
        <span className="haunt-chip haunt-chip--hot">9 d</span> <Ghost size={14} /> Fix the bike
      </div>
    </div>
  );
}

function NoteMock() {
  return (
    <div className="mock-note">
      <b>Gym · Exercises</b>
      <span><i data-on="true"><Check size={11} strokeWidth={3} /></i> Squats 3×8</span>
      <span><i /> Bench 3×8</span>
      <span><i /> Rows 3×10</span>
    </div>
  );
}

interface Step {
  key: string;
  art: ReactNode;
  title: string;
  lead: string;
}

const STEPS: Step[] = [
  {
    key: "welcome",
    art: <img src="/icon.svg" alt="" className="wt-icon" onError={(e) => (e.currentTarget.style.display = "none")} />,
    title: "Quests",
    lead: "A simple to-do list that lives in your status bar. Open the app to plan. Tick things off from anywhere.",
  },
  {
    key: "capsule",
    art: <LiveMock />,
    title: "Today, in your status bar",
    lead: "The Live Update shows what's next in the status bar and on the lock screen, counting down to timed tasks. Tick it off from there, or tap it to see today, add or edit anything, without opening the app.",
  },
  {
    key: "add",
    art: <QuickAddMock />,
    title: "Add in one line",
    lead: "Type naturally. Dates, times, repeats like “every 2 weeks” and #lists are picked up as you type. Reminders arrive at the time you set, with Done and Snooze.",
  },
  {
    key: "day",
    art: <DayMock />,
    title: "Your day",
    lead: "The dial shows your day: sleep, routines and timed tasks around the clock. A task with no date can haunt you, growing louder each day it waits.",
  },
  {
    key: "notes",
    art: <NoteMock />,
    title: "Notes",
    lead: "Keep what a task needs in a note: exercises for Gym, lunch options, who to pay and why. Link it from the task and tick its checklist without opening the app.",
  },
];

/** The help pages, from Settings → How Quests works. */
export function Walkthrough({ onClose }: Props) {
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const last = i === STEPS.length - 1;
  const go = (n: number) => {
    haptic("selection");
    setDir(n > i ? 1 : -1);
    setI(n);
  };
  const ex = STEPS[i];

  return (
    <div className="wt" role="dialog" aria-label="How Quests works">
      <div className="wt__top">
        {i > 0 ? (
          <button type="button" className="icon-btn" onClick={() => go(i - 1)} aria-label="Back">
            <ChevronLeft size={24} />
          </button>
        ) : (
          <span className="icon-btn" />
        )}
        <div className="wt__dots" aria-label={`Step ${i + 1} of ${STEPS.length}`}>
          {STEPS.map((_, n) => (
            <motion.i key={n} animate={{ width: n === i ? 20 : 7, opacity: n === i ? 1 : 0.35 }} />
          ))}
        </div>
        <button type="button" className="link" onClick={onClose}>Close</button>
      </div>

      <AnimatePresence mode="wait" custom={dir} initial={false}>
        <motion.div
          key={i}
          className="wt__page"
          custom={dir}
          initial={{ opacity: 0, x: 40 * dir }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -40 * dir }}
          transition={{ type: "spring", stiffness: 420, damping: 40 }}
        >
          <div className="wt__art">{ex.art}</div>
          <h1 className={ex.key === "welcome" ? "wt__name" : undefined}>{ex.title}</h1>
          <p className="wt__lead">{ex.lead}</p>
        </motion.div>
      </AnimatePresence>

      <div className="wt__foot">
        <motion.button type="button" className="btn-primary" onClick={() => (last ? (haptic("success"), onClose()) : go(i + 1))} whileTap={{ scale: 0.97 }}>
          {last ? "Done" : "Continue"}
        </motion.button>
      </div>
    </div>
  );
}
