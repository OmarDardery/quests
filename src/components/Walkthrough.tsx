import { Check, ChevronLeft, Clock, Ghost, Repeat as RepeatIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ReactNode, useState } from "react";
import { LIST_COLORS } from "../engine/seed";
import { haptic } from "../lib/haptics";
import { ListBadge } from "./icons";

interface Props {
  onClose: () => void;
}

function IslandMock() {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string[]>([]);
  const tasks = [
    { t: "Dishes", c: LIST_COLORS.orange, l: "Chores", time: "20:00" },
    { t: "Flashcards", c: LIST_COLORS.blue, l: "Study", time: null },
    { t: "Call the dentist", c: LIST_COLORS.green, l: "Personal", time: null },
  ];
  const left = tasks.filter((x) => !done.includes(x.t));
  const pct = (tasks.length - left.length) / tasks.length;
  const ring = (size: number) => {
    const r = size / 2 - size * 0.08;
    const c = 2 * Math.PI * r;
    return (
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="mock-ring">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(244,238,225,.18)" strokeWidth={size * 0.15} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={left.length ? "#8EB8FF" : "#8FD18F"}
          strokeWidth={size * 0.15}
          strokeLinecap="round"
          strokeDasharray={c}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
    );
  };
  return (
    <div className="mock-phone mock-phone--island">
      <div className="mock-status"><span>9:41</span></div>
      <div className="mock-island-wrap">
        <motion.div
          layout
          className={open ? "mock-island mock-island--open" : "mock-island"}
          transition={{ type: "spring", stiffness: 420, damping: 32 }}
          onClick={() => !open && (haptic("light"), setOpen(true))}
        >
          {!open ? (
            <motion.div layout="position" className="mock-pill">
              {ring(16)}
              <b>{left.length ? `${left.length} left` : "All done"}</b>
              {left[0] && <span>· {left[0].t}</span>}
            </motion.div>
          ) : (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mock-panel">
              <div className="mock-panel__head">
                {ring(28)}
                <div>
                  <b>{left.length ? `${left.length} left today` : "All done"}</b>
                  <span>{tasks.length - left.length} of {tasks.length} done</span>
                </div>
                <button type="button" aria-label="Close" onClick={(e) => (e.stopPropagation(), haptic("light"), setOpen(false))}>⌃</button>
              </div>
              {tasks.map((x) => {
                const d = done.includes(x.t);
                return (
                  <button
                    type="button"
                    key={x.t}
                    className="mock-task"
                    data-done={d}
                    onClick={(e) => {
                      e.stopPropagation();
                      haptic(d ? "selection" : "success");
                      setDone((cur) => (d ? cur.filter((t) => t !== x.t) : [...cur, x.t]));
                    }}
                  >
                    <i style={{ borderColor: x.c }}>{d && <Check size={11} strokeWidth={3.5} />}</i>
                    <span>{x.t}<small>{x.time ? `${x.time} · ` : ""}{x.l}</small></span>
                  </button>
                );
              })}
              <div className="mock-add">Add a task for today</div>
            </motion.div>
          )}
        </motion.div>
      </div>
      <p className="mock-caption">{open ? "Tick a task off" : "Tap the island"}</p>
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
    lead: "A simple to-do list that floats over your phone. Open the app to plan. Tick things off from anywhere.",
  },
  {
    key: "capsule",
    art: <IslandMock />,
    title: "Today, over every app",
    lead: "The island floats under the status bar wherever you are. Swipe it right to finish what it shows, left for the next. Tap it to see today, add or edit anything, without opening the app.",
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
    lead: "Keep what a task needs in a note: exercises for Gym, lunch options, who to pay and why. Link it from the task and tick its checklist from the island.",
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
