import { AlarmClock, ArrowLeft, Bell, BookOpen, Briefcase, Check, Dumbbell, Flame, Home, Radio, Repeat, Shield, Sparkles } from "lucide-react";
import { ReactNode, useState } from "react";
import { StarterPack } from "../engine";
import { CapsuleStatus } from "../types/quests";

interface Props {
  /** "setup" runs the whole first-run flow; "replay" shows only the explainer screens. */
  mode: "setup" | "replay";
  capsule: CapsuleStatus | null;
  onRequestNotifications?: () => Promise<void>;
  onOpenExactAlarms?: () => Promise<void>;
  onOpenLiveUpdates?: () => Promise<void>;
  onFinish: (name: string, pack: StarterPack) => void;
  onClose?: () => void;
}

const PACKS: { id: StarterPack; title: string; sub: string; Icon: typeof Home }[] = [
  { id: "home", title: "Home", sub: "Chores: dishes, laundry, bills", Icon: Home },
  { id: "work", title: "Work", sub: "Inbox, deep work, shut-down", Icon: Briefcase },
  { id: "student", title: "Study", sub: "Notes, study blocks, flashcards", Icon: BookOpen },
  { id: "fitness", title: "Fitness", sub: "Mobility, training, water", Icon: Dumbbell },
  { id: "blank", title: "Start empty", sub: "Add your own tasks", Icon: Sparkles },
];

function MockTask({ title, meta, done = false }: { title: string; meta: ReactNode; done?: boolean }) {
  return (
    <div className="task task--mock" data-done={done} aria-hidden>
      <span className="check" data-on={done}>
        <Check size={16} strokeWidth={3} />
      </span>
      <div className="task__body">
        <span className="task__title">{title}</span>
        <div className="task__meta">{meta}</div>
      </div>
    </div>
  );
}

function Explainers(): { key: string; title: ReactNode; lead: string; art: ReactNode }[] {
  return [
    {
      key: "welcome",
      title: (
        <>
          Quests<span className="dot">.</span>
        </>
      ),
      lead: "A to-do list for your tasks and routines, with a live counter in your status bar.",
      art: (
        <div className="wt-art">
          <MockTask title="Make the bed" meta={<span>Morning</span>} done />
          <MockTask title="Dishes" meta={<span><Repeat size={11} /> Every day</span>} />
          <MockTask title="Call the dentist" meta={<span>Today</span>} />
        </div>
      ),
    },
    {
      key: "kinds",
      title: "Three kinds of task",
      lead: "To-dos happen once. Routines repeat on the days you pick. Weekly tasks happen once a week, any day.",
      art: (
        <div className="wt-art">
          <MockTask title="Renew passport" meta={<><span className="pill">To-do</span><span>Fri 20 Dec</span></>} />
          <MockTask title="Laundry" meta={<><span className="pill">Routine</span><span><Repeat size={11} /> Wed · Sat</span></>} />
          <MockTask title="Deep clean one room" meta={<><span className="pill">Weekly</span><span>This week</span></>} />
        </div>
      ),
    },
    {
      key: "today",
      title: "Clear the day",
      lead: "Today counts what's due today. Hit 100% and your streak grows at reset. A shield covers a missed day, and you earn a new one every 7 days. Days with nothing due never break it.",
      art: (
        <div className="panel wt-today" aria-hidden>
          <div className="spread">
            <span className="label">Wednesday</span>
            <span className="streak">
              <Flame size={15} /> <span className="num">12</span>
              <span className="shields">
                <Shield size={13} fill="currentColor" data-on />
                <Shield size={13} fill="currentColor" data-on />
                <Shield size={13} />
              </span>
            </span>
          </div>
          <div className="today-head__pct">
            <b>60</b>
            <span>%</span>
          </div>
          <div className="bar">
            <i style={{ transform: "scaleX(0.6)" }} />
          </div>
          <div className="today-head__status label">
            <span>2 left</span>
            <span>Resets in 9h 12m</span>
          </div>
        </div>
      ),
    },
    {
      key: "capsule",
      title: "Live in your status bar",
      lead: "On Android 16 your day shows as a live chip next to the clock: tasks left and time until reset. Older Android versions show the same as a regular notification. The focus timer gets one too.",
      art: (
        <div className="wt-phone" aria-hidden>
          <div className="wt-statusbar">
            <span className="num">9:41</span>
            <span className="wt-chip">
              <Radio size={11} /> 2 left · 4h
            </span>
            <span className="wt-sb-right" />
          </div>
          <div className="wt-notif">
            <div className="spread">
              <span className="label">Quests · Streak 12d</span>
            </div>
            <b>Today · 60%</b>
            <span className="muted">2 tasks left · resets in 4h 05m</span>
            <div className="bar bar--light">
              <i style={{ transform: "scaleX(0.6)" }} />
            </div>
          </div>
        </div>
      ),
    },
    {
      key: "reminders",
      title: "Reminders that arrive",
      lead: "Give any task a reminder time. If the day isn't done, you get a heads-up 3 hours before reset. Reminders are set again after your phone restarts.",
      art: (
        <div className="wt-art">
          <div className="wt-notif" aria-hidden>
            <span className="label">
              <Bell size={11} /> Quests · 18:00
            </span>
            <b>Dishes</b>
            <span className="muted">Scheduled for today</span>
          </div>
          <div className="wt-notif" aria-hidden>
            <span className="label">
              <AlarmClock size={11} /> Quests · 01:00
            </span>
            <b>Day ends in 3h</b>
            <span className="muted">2 tasks left today · 12-day streak at stake</span>
          </div>
        </div>
      ),
    },
  ];
}

export function Walkthrough({ mode, capsule, onRequestNotifications, onOpenExactAlarms, onOpenLiveUpdates, onFinish, onClose }: Props) {
  const explainers = Explainers();
  const needsPermissions = mode === "setup" && !!capsule?.supported;
  const steps = explainers.length + (mode === "setup" ? 1 : 0) + (needsPermissions ? 1 : 0);
  const [i, setI] = useState(0);
  const [name, setName] = useState("");
  const [pack, setPack] = useState<StarterPack>("home");
  const [busy, setBusy] = useState(false);

  const isSetup = mode === "setup" && i === explainers.length;
  const isPerms = needsPermissions && i === explainers.length + 1;
  const last = i === steps - 1;
  const finish = () => (mode === "setup" ? onFinish(name, pack) : onClose?.());
  const next = () => (last ? finish() : setI(i + 1));

  const ex = explainers[i];
  return (
    <div className="wt" role="dialog" aria-label="How Quests works">
      <div className="wt__top">
        {i > 0 ? (
          <button type="button" className="btn btn--icon" onClick={() => setI(i - 1)} aria-label="Back">
            <ArrowLeft size={18} />
          </button>
        ) : (
          <span style={{ width: 44 }} />
        )}
        <div className="wt__dots" aria-label={`Step ${i + 1} of ${steps}`}>
          {Array.from({ length: steps }, (_, n) => (
            <i key={n} data-on={n <= i} />
          ))}
        </div>
        {mode === "replay" ? (
          <button type="button" className="btn btn--sm btn--quiet" onClick={onClose}>
            Close
          </button>
        ) : i < explainers.length ? (
          <button type="button" className="btn btn--sm btn--quiet" onClick={() => setI(explainers.length)}>
            Skip
          </button>
        ) : (
          <span style={{ width: 44 }} />
        )}
      </div>

      {ex && (
        <div className="wt__page" key={ex.key}>
          <div className="wt__art">{ex.art}</div>
          <h1 className={ex.key === "welcome" ? "wt__name" : undefined}>{ex.title}</h1>
          <p className="wt__lead">{ex.lead}</p>
        </div>
      )}

      {isSetup && (
        <div className="wt__page" key="setup">
          <h1>Set up</h1>
          <div className="field">
            <label htmlFor="wt-name">Your name</label>
            <input id="wt-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Optional" maxLength={24} autoComplete="given-name" />
          </div>
          <div className="field">
            <span className="field__label">Starter tasks</span>
            <div className="stack" style={{ gap: 8 }}>
              {PACKS.map(({ id, title, sub, Icon }) => (
                <button key={id} type="button" className="option" aria-pressed={pack === id} onClick={() => setPack(id)}>
                  <Icon size={20} aria-hidden />
                  <span>
                    <b>{title}</b>
                    <span className="muted">{sub}</span>
                  </span>
                </button>
              ))}
            </div>
            <span className="hint">Edit or delete any of them later.</span>
          </div>
        </div>
      )}

      {isPerms && (
        <div className="wt__page" key="perms">
          <h1>Turn on notifications</h1>
          <p className="wt__lead">Quests needs these for the status-bar counter and reminders. Nothing leaves your phone.</p>
          <div className="stack" style={{ gap: 8 }}>
            <PermRow
              title="Notifications"
              sub="Status-bar counter, reminders, focus timer"
              ok={!!capsule?.notificationsEnabled}
              busy={busy}
              onClick={async () => {
                setBusy(true);
                await onRequestNotifications?.();
                setBusy(false);
              }}
            />
            {(capsule?.sdkInt ?? 0) >= 31 && (
              <PermRow
                title="Alarms & reminders"
                sub="So reminders fire on the minute"
                ok={!!capsule?.exactAlarmsAllowed}
                busy={busy}
                onClick={() => onOpenExactAlarms?.() ?? Promise.resolve()}
              />
            )}
            {(capsule?.sdkInt ?? 0) >= 36 && (
              <PermRow
                title="Live updates"
                sub="Lets the counter sit next to the clock"
                ok={!!capsule?.promotedNotificationsEnabled}
                busy={busy}
                onClick={() => onOpenLiveUpdates?.() ?? Promise.resolve()}
              />
            )}
          </div>
          <span className="hint">You can change these later in Settings.</span>
        </div>
      )}

      <div className="wt__foot">
        <button type="button" className="btn btn--primary btn--block btn--lg" onClick={next}>
          {last ? (mode === "setup" ? "Start" : "Done") : "Next"}
        </button>
      </div>
    </div>
  );
}

function PermRow({ title, sub, ok, busy, onClick }: { title: string; sub: string; ok: boolean; busy: boolean; onClick: () => Promise<void> }) {
  return (
    <div className="option" data-static>
      <span className="check check--sm" data-on={ok} aria-hidden>
        <Check size={12} strokeWidth={3} />
      </span>
      <span style={{ flex: 1 }}>
        <b>{title}</b>
        <span className="muted">{sub}</span>
      </span>
      {ok ? (
        <span className="label tone-success">On</span>
      ) : (
        <button type="button" className="btn btn--sm btn--accent" disabled={busy} onClick={() => void onClick()}>
          Allow
        </button>
      )}
    </div>
  );
}
