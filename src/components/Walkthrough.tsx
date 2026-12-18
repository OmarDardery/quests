import { Bell, Check, ChevronLeft, Clock, Repeat as RepeatIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ReactNode, useState } from "react";
import { LIST_COLORS, STARTERS, StarterList } from "../engine/seed";
import { haptic } from "../lib/haptics";
import { CapsuleStatus } from "../types/quests";
import { ListBadge } from "./icons";
import { Switch } from "./Sheet";

interface Props {
  mode: "setup" | "replay";
  capsule: CapsuleStatus | null;
  onFinish: (starters: StarterList[], examples: boolean) => void;
  onClose?: () => void;
  onRequestNotifications?: () => Promise<void>;
  onOpenExactAlarms?: () => Promise<void>;
  onOpenLiveUpdates?: () => Promise<void>;
  onOpenOverlay?: () => Promise<void>;
  onKeepRunning?: () => Promise<void>;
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

interface Step {
  key: string;
  art: ReactNode;
  title: string;
  lead: string;
}

export function Walkthrough({ mode, capsule, onFinish, onClose, onRequestNotifications, onOpenExactAlarms, onOpenLiveUpdates, onOpenOverlay, onKeepRunning }: Props) {
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const [starters, setStarters] = useState<StarterList[]>(["chores", "routine", "personal"]);
  const [examples, setExamples] = useState(true);
  const [busy, setBusy] = useState(false);

  const explainers: Step[] = [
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
  ];
  const setup = mode === "setup";
  const perms = setup && !!capsule?.supported;
  const total = explainers.length + (setup ? 1 : 0) + (perms ? 1 : 0);
  const last = i === total - 1;
  const go = (n: number) => {
    haptic("selection");
    setDir(n > i ? 1 : -1);
    setI(n);
  };
  const next = () => {
    if (!last) return go(i + 1);
    haptic("success");
    if (setup) onFinish(starters, examples);
    else onClose?.();
  };
  const ex = explainers[i];
  const isLists = setup && i === explainers.length;
  const isPerms = perms && i === explainers.length + 1;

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
        <div className="wt__dots" aria-label={`Step ${i + 1} of ${total}`}>
          {Array.from({ length: total }, (_, n) => (
            <motion.i key={n} animate={{ width: n === i ? 20 : 7, opacity: n === i ? 1 : 0.35 }} />
          ))}
        </div>
        {mode === "replay" ? (
          <button type="button" className="link" onClick={onClose}>Close</button>
        ) : i < explainers.length ? (
          <button type="button" className="link" onClick={() => go(explainers.length)}>Skip</button>
        ) : (
          <span className="icon-btn" />
        )}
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
          {ex && (
            <>
              <div className="wt__art">{ex.art}</div>
              <h1 className={ex.key === "welcome" ? "wt__name" : undefined}>{ex.title}</h1>
              <p className="wt__lead">{ex.lead}</p>
            </>
          )}
          {isLists && (
            <>
              <h1>Your lists</h1>
              <p className="wt__lead">Group tasks however you think. Pick a few to start; you can rename, recolour and add more any time.</p>
              <ul className="group">
                {(Object.keys(STARTERS) as StarterList[]).map((k) => {
                  const s = STARTERS[k];
                  const on = starters.includes(k);
                  return (
                    <li key={k}>
                      <button
                        type="button"
                        className="cell"
                        aria-pressed={on}
                        onClick={() => {
                          haptic("selection");
                          setStarters((cur) => (on ? cur.filter((x) => x !== k) : [...cur, k]));
                        }}
                      >
                        <ListBadge list={s} size={30} />
                        <span className="cell__label">{s.name}</span>
                        <span className="pick" data-on={on}>{on && <Check size={14} strokeWidth={3} />}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <ul className="group">
                <li className="cell">
                  <span className="cell__main">
                    <span className="cell__label">Add a few examples</span>
                    <span className="cell__sub">Like “Dishes, daily at 20:00”. Delete them any time.</span>
                  </span>
                  <Switch checked={examples} onChange={setExamples} label="Add examples" />
                </li>
              </ul>
            </>
          )}
          {isPerms && (
            <>
              <h1>A few quick permissions</h1>
              <p className="wt__lead">So the island can float over other apps and reminders can arrive on time.</p>
              <ul className="group">
                <PermRow title="Floating island" sub="Allow “Display over other apps”" ok={!!capsule?.overlayAllowed} busy={busy} onClick={() => onOpenOverlay?.() ?? Promise.resolve()} />
                {capsule?.batteryUnrestricted !== undefined && (
                  <PermRow title="Keep it running" sub="So Android doesn't pause the island" ok={capsule.batteryUnrestricted} busy={busy} onClick={() => onKeepRunning?.() ?? Promise.resolve()} />
                )}
                <PermRow
                  title="Notifications"
                  sub="Counter, buttons and reminders"
                  ok={!!capsule?.notificationsEnabled}
                  busy={busy}
                  onClick={async () => {
                    setBusy(true);
                    await onRequestNotifications?.();
                    setBusy(false);
                  }}
                />
                {(capsule?.sdkInt ?? 0) >= 31 && (
                  <PermRow title="Alarms & reminders" sub="So reminders fire on the minute" ok={!!capsule?.exactAlarmsAllowed} busy={busy} onClick={() => onOpenExactAlarms?.() ?? Promise.resolve()} />
                )}
                {(capsule?.sdkInt ?? 0) >= 36 && (
                  <PermRow title="Live updates" sub="Puts the counter next to the clock" ok={!!capsule?.promotedNotificationsEnabled} busy={busy} onClick={() => onOpenLiveUpdates?.() ?? Promise.resolve()} />
                )}
              </ul>
              <p className="footnote">You can change these later in Settings.</p>
            </>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="wt__foot">
        <motion.button type="button" className="btn-primary" onClick={next} whileTap={{ scale: 0.97 }}>
          {last ? (setup ? "Start" : "Done") : "Continue"}
        </motion.button>
      </div>
    </div>
  );
}

function PermRow({ title, sub, ok, busy, onClick }: { title: string; sub: string; ok: boolean; busy: boolean; onClick: () => Promise<void> }) {
  return (
    <li className="cell">
      <span className="tile-icon" style={{ background: ok ? "var(--green)" : "var(--red)" }}>
        <Bell size={16} />
      </span>
      <span className="cell__main">
        <span className="cell__label">{title}</span>
        <span className="cell__sub">{sub}</span>
      </span>
      {ok ? (
        <span className="tone-green cell__value">On</span>
      ) : (
        <button type="button" className="btn-small" disabled={busy} onClick={() => void onClick()}>
          Allow
        </button>
      )}
    </li>
  );
}
