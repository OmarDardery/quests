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
}

function CapsuleMock() {
  const [done, setDone] = useState(0);
  const tasks = [
    { t: "Dishes", c: LIST_COLORS.orange, l: "Chores" },
    { t: "Flashcards", c: LIST_COLORS.blue, l: "Study" },
    { t: "Call the dentist", c: LIST_COLORS.green, l: "Personal" },
  ];
  const cur = tasks[done] ?? null;
  const left = tasks.length - done;
  return (
    <div className="mock-phone">
      <div className="mock-status">
        <span>9:41</span>
        <motion.span key={left} className="mock-chip" initial={{ scale: 0.8 }} animate={{ scale: 1 }}>
          <Check size={11} strokeWidth={3} /> {left ? `${left} left` : "Done"}
        </motion.span>
      </div>
      <div className="mock-notif">
        <div className="mock-notif__app"><span className="mock-app-dot" /> Quests · {done}/{tasks.length}</div>
        <AnimatePresence mode="wait">
          <motion.div key={cur?.t ?? "done"} className="mock-notif__text" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.18 }}>
            <b>{cur ? cur.t : "All done"}</b>
            <span>{cur ? `${left} left · ${cur.l}` : "3 of 3"}</span>
          </motion.div>
        </AnimatePresence>
        <div className="mock-bar">
          {tasks.map((x, i) => (
            <i key={i} style={{ background: x.c, opacity: i < done ? 1 : 0.28 }} />
          ))}
        </div>
        <div className="mock-actions">
          <button type="button" onClick={() => (haptic("success"), setDone((d) => (d + 1) % (tasks.length + 1)))}>Done</button>
          <button type="button" onClick={() => haptic("selection")}>Next</button>
          <button type="button" onClick={() => haptic("selection")}>Add</button>
        </div>
      </div>
      <p className="mock-caption">Try the Done button</p>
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

export function Walkthrough({ mode, capsule, onFinish, onClose, onRequestNotifications, onOpenExactAlarms, onOpenLiveUpdates }: Props) {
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
      lead: "A simple to-do list that lives in your status bar. Open the app to plan. Tick things off from anywhere.",
    },
    {
      key: "capsule",
      art: <CapsuleMock />,
      title: "Today, next to the clock",
      lead: "The counter shows what's left today. Done ticks off the task shown, Next skips to another, and Add lets you type a new one without opening the app.",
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
              <h1>Allow notifications</h1>
              <p className="wt__lead">So the counter can sit in your status bar and reminders can arrive on time.</p>
              <ul className="group">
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
