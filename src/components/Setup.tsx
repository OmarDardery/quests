import { AlarmClock, Bell, BellRing, BedDouble, Check, ChevronLeft, Clock, Hourglass, Maximize, Moon, Music, Plus, Radio, Sliders, Sparkles, Sun, Sunrise, Sunset, Timer, Vibrate, Volume2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { dialFor, finishSetup, fullWindow, resetHourFor, setupDraft } from "../engine";
import { PALETTES, paletteTokens } from "../engine/palettes";
import { ROUTINE_TEMPLATES, STARTERS, StarterList } from "../engine/seed";
import { useSystemDark } from "../hooks/useApp";
import { capsuleApi } from "../lib/bridge";
import { haptic } from "../lib/haptics";
import { AppSettings, CapsuleStatus, PlannerSettings, SetupDraft, ThemeChoice } from "../types/quests";
import { Dial } from "./Dial";
import { Row, TimeSelect } from "./DayPlannerSettings";
import { ListBadge } from "./icons";
import { Switch } from "./Sheet";

type StepKey = "name" | "lists" | "sleep" | "routines" | "alarm" | "island" | "notify" | "feel" | "palette" | "perms";

const STEPS: Record<SetupDraft["mode"] | "planner", StepKey[]> = {
  simple: ["name", "sleep", "palette", "perms"],
  custom: ["name", "lists", "sleep", "routines", "alarm", "island", "notify", "feel", "perms"],
  planner: ["sleep", "routines", "alarm", "perms"],
};

const THEMES: { id: ThemeChoice; label: string }[] = [
  { id: "system", label: "Auto" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

interface Props {
  /** First run, or an existing user setting up the Day planner. */
  kind: "first" | "planner";
  capsule: CapsuleStatus | null;
  onFinish: (draft: SetupDraft) => void;
  /** Planner run: close without changes. */
  onClose?: () => void;
  /** Planner run: the user's current planner, to start from. */
  initialPlanner?: PlannerSettings;
  /** First run: open the "How Quests works" explainer. */
  onHelp?: () => void;
  onRequestNotifications?: () => Promise<void>;
  onOpenExactAlarms?: () => Promise<void>;
  onOpenLiveUpdates?: () => Promise<void>;
  onOpenOverlay?: () => Promise<void>;
  onKeepRunning?: () => Promise<void>;
}

function Segmented<T extends string>({ id, value, options, onChange }: { id: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="segmented segmented--sm" role="tablist">
      {options.map((o) => (
        <button key={o.id} type="button" role="tab" aria-selected={value === o.id} onClick={() => (haptic("selection"), onChange(o.id))}>
          {o.label}
          {value === o.id && <motion.span layoutId={`seg-${id}`} className="segmented__pill" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
        </button>
      ))}
    </div>
  );
}

function PermRow({ title, sub, ok, onClick }: { title: string; sub: string; ok: boolean; onClick: () => Promise<void> | void }) {
  const [busy, setBusy] = useState(false);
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
        <button type="button" className="btn-small" disabled={busy} onClick={async () => (setBusy(true), await onClick(), setBusy(false))}>
          Allow
        </button>
      )}
    </li>
  );
}

/** One routine's steps: template steps toggle on and off, your own can be added and removed. */
function RoutineSteps({ kind, steps, onChange }: { kind: "morning" | "evening"; steps: string[]; onChange: (s: string[]) => void }) {
  const [text, setText] = useState("");
  const templates = ROUTINE_TEMPLATES[kind];
  const own = steps.filter((s) => !templates.includes(s));
  const toggle = (t: string) => {
    haptic("selection");
    onChange(steps.includes(t) ? steps.filter((x) => x !== t) : [...templates.filter((x) => x === t || steps.includes(x)), ...own]);
  };
  const add = () => {
    const t = text.trim();
    if (!t || steps.includes(t)) return;
    haptic("light");
    onChange([...steps, t]);
    setText("");
  };
  return (
    <div className="setup-steps">
      <div className="setup-chips">
        {templates.map((t) => (
          <button key={t} type="button" className="setup-chip" aria-pressed={steps.includes(t)} onClick={() => toggle(t)}>
            {steps.includes(t) && <Check size={13} strokeWidth={3} />} {t}
          </button>
        ))}
        {own.map((t) => (
          <button key={t} type="button" className="setup-chip" aria-pressed aria-label={`Remove ${t}`} onClick={() => (haptic("selection"), onChange(steps.filter((x) => x !== t)))}>
            {t} <X size={13} />
          </button>
        ))}
      </div>
      <form className="setup-add" onSubmit={(e) => (e.preventDefault(), add())}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a step" aria-label={`Add a ${kind} step`} />
        <button type="submit" className="icon-btn icon-btn--fill" aria-label="Add step" disabled={!text.trim()}>
          <Plus size={18} />
        </button>
      </form>
    </div>
  );
}

export function Setup({ kind, capsule, onFinish, onClose, onHelp, initialPlanner, onRequestNotifications, onOpenExactAlarms, onOpenLiveUpdates, onOpenOverlay, onKeepRunning }: Props) {
  const [draft, setDraft] = useState<SetupDraft | null>(() => {
    if (kind !== "planner") return null;
    const d = setupDraft("custom");
    if (initialPlanner) d.settings.planner = { ...initialPlanner, enabled: true, alarm: { ...initialPlanner.alarm, enabled: true } };
    return d;
  });
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const systemDark = useSystemDark();
  const steps = draft ? STEPS[kind === "planner" ? "planner" : draft.mode] : [];
  const step = steps[i];
  const last = i === steps.length - 1;
  const s = draft?.settings;
  const p = s?.planner;
  const android = !!capsule?.supported;

  // Live preview: the palette and theme being chosen recolour the whole setup (first run only).
  const theme = s?.theme === "system" || !s ? (systemDark ? "dark" : "light") : s.theme;
  useEffect(() => {
    if (kind !== "first" || !s) return;
    const root = document.documentElement;
    root.setAttribute("data-theme", theme);
    const tokens = paletteTokens(s.palette, theme, s.palette === "system" ? capsule?.systemColors ?? null : null);
    for (const [k, v] of Object.entries(tokens)) root.style.setProperty(`--${k}`, v);
  }, [kind, s?.palette, theme, capsule?.systemColors]); // eslint-disable-line react-hooks/exhaustive-deps

  const preview = useMemo(() => {
    if (!draft || step !== "sleep") return null;
    const now = new Date();
    const st = finishSetup(now, draft);
    const w = fullWindow(now.getTime());
    return dialFor(st, now.getTime(), w.from, w.to);
  }, [draft, step]);

  const set = (patch: Partial<AppSettings>) => setDraft((d) => d && { ...d, settings: { ...d.settings, ...patch } });
  const plan = (patch: Partial<PlannerSettings>) => setDraft((d) => d && { ...d, settings: { ...d.settings, planner: { ...d.settings.planner, ...patch } } });
  const alarm = (patch: Partial<PlannerSettings["alarm"]>) => p && plan({ alarm: { ...p.alarm, ...patch } });

  const go = (n: number) => {
    haptic("selection");
    setDir(n > i ? 1 : -1);
    setI(n);
  };
  const start = (mode: SetupDraft["mode"]) => {
    haptic("light");
    setDir(1);
    setDraft(setupDraft(mode));
    setI(0);
  };
  const back = () => {
    if (i > 0) return go(i - 1);
    if (kind === "first") {
      haptic("selection");
      setDir(-1);
      setDraft(null);
    } else onClose?.();
  };
  const next = () => {
    if (!draft) return;
    if (!last) return go(i + 1);
    haptic("success");
    onFinish({ ...draft, settings: { ...draft.settings, systemColors: draft.settings.palette === "system" ? capsule?.systemColors ?? null : draft.settings.systemColors } });
  };
  const pickSound = async () => {
    if (!p) return;
    const r = await capsuleApi.pickAlarmSound(p.alarm.sound);
    if (r) alarm({ sound: r.uri, soundTitle: r.uri ? r.title : null });
  };

  const autoReset = p ? resetHourFor(p.wake) : 4;
  const sdk = capsule?.sdkInt ?? 0;

  return (
    <div className="wt setup" role="dialog" aria-label={kind === "planner" ? "Set up the Day planner" : "Set up Quests"}>
      <div className="wt__top">
        {draft || kind === "planner" ? (
          <button type="button" className="icon-btn" onClick={back} aria-label={i === 0 && kind === "planner" ? "Close" : "Back"}>
            {i === 0 && kind === "planner" ? <X size={22} /> : <ChevronLeft size={24} />}
          </button>
        ) : (
          <span className="icon-btn" />
        )}
        {draft && (
          <div className="wt__dots" aria-label={`Step ${i + 1} of ${steps.length}`}>
            {steps.map((k, n) => (
              <motion.i key={k} animate={{ width: n === i ? 20 : 7, opacity: n <= i ? 1 : 0.35 }} />
            ))}
          </div>
        )}
        <span className="icon-btn" />
      </div>

      <AnimatePresence mode="wait" custom={dir} initial={false}>
        <motion.div
          key={draft ? `${draft.mode}-${step}` : "mode"}
          className="wt__page"
          custom={dir}
          initial={{ opacity: 0, x: 40 * dir }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -40 * dir }}
          transition={{ type: "spring", stiffness: 420, damping: 40 }}
        >
          {!draft && (
            <>
              <div className="wt__art">
                <img src="/icon.svg" alt="" className="wt-icon" onError={(e) => (e.currentTarget.style.display = "none")} />
              </div>
              <h1 className="wt__name">Quests</h1>
              <p className="wt__lead">Let's set it up your way. You can change everything later in Settings.</p>
              <div className="setup-modes">
                <motion.button type="button" className="setup-mode" whileTap={{ scale: 0.98 }} onClick={() => start("simple")}>
                  <span className="tile-icon" style={{ background: "var(--tint)" }}><Sparkles size={18} /></span>
                  <span className="setup-mode__text">
                    <b>Simple</b>
                    <span>Four quick steps. Sensible defaults for the rest.</span>
                  </span>
                </motion.button>
                <motion.button type="button" className="setup-mode" whileTap={{ scale: 0.98 }} onClick={() => start("custom")}>
                  <span className="tile-icon" style={{ background: "var(--indigo)" }}><Sliders size={18} /></span>
                  <span className="setup-mode__text">
                    <b>Custom</b>
                    <span>Choose everything: lists, routines, alarm, Live Update and notifications.</span>
                  </span>
                </motion.button>
              </div>
              {onHelp && (
                <button type="button" className="link setup-help" onClick={onHelp}>
                  How Quests works
                </button>
              )}
            </>
          )}

          {draft && s && p && step === "name" && (
            <>
              <h1>What should we call you?</h1>
              <p className="wt__lead">For a friendly hello. You can leave it empty.</p>
              <input
                className="setup-input"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && next()}
                placeholder="Your name"
                aria-label="Your name"
                autoComplete="given-name"
                maxLength={40}
              />
            </>
          )}

          {draft && step === "lists" && (
            <>
              <h1>Your lists</h1>
              <p className="wt__lead">Pick a few to start. Rename, recolour or add more any time.</p>
              <ul className="group">
                {(Object.keys(STARTERS) as StarterList[]).map((k) => {
                  const st = STARTERS[k];
                  const on = draft.starters.includes(k);
                  return (
                    <li key={k}>
                      <button
                        type="button"
                        className="cell"
                        aria-pressed={on}
                        onClick={() => (haptic("selection"), setDraft({ ...draft, starters: on ? draft.starters.filter((x) => x !== k) : [...draft.starters, k] }))}
                      >
                        <ListBadge list={st} size={30} />
                        <span className="cell__label">{st.name}</span>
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
                  <Switch checked={draft.examples} onChange={(v) => setDraft({ ...draft, examples: v })} label="Add examples" />
                </li>
              </ul>
            </>
          )}

          {draft && s && p && step === "sleep" && (
            <>
              <h1>Your day</h1>
              <p className="wt__lead">When do you get up and go to bed? Quests rings you awake, keeps nights quiet and plans around your sleep.</p>
              {preview && (
                <div className="setup-dial">
                  <Dial variant="full" model={{ ...preview, wake: null, bed: null }} />
                </div>
              )}
              <ul className="group">
                <Row icon={<Moon size={16} />} color="var(--indigo)" label="Day planner" sub="Wake and bed times, routines, quiet nights">
                  <Switch checked={p.enabled} onChange={(v) => plan({ enabled: v })} label="Day planner" />
                </Row>
                {p.enabled && (
                  <>
                    <Row icon={<Sun size={16} />} color="var(--yellow)" label="Weekdays" sub="Wake · bed">
                      <span className="time-pair">
                        <TimeSelect value={p.wake} onChange={(v) => plan({ wake: v })} label="Weekday wake" />
                        <TimeSelect value={p.bed} onChange={(v) => plan({ bed: v })} label="Weekday bed" />
                      </span>
                    </Row>
                    <Row icon={<Sun size={16} />} color="var(--orange)" label="Weekends" sub="Wake · bed">
                      <span className="time-pair">
                        <TimeSelect value={p.weekendWake} onChange={(v) => plan({ weekendWake: v })} label="Weekend wake" />
                        <TimeSelect value={p.weekendBed} onChange={(v) => plan({ weekendBed: v })} label="Weekend bed" />
                      </span>
                    </Row>
                    <Row icon={<AlarmClock size={16} />} color="var(--red)" label="Wake alarm" sub="Rings at your wake time">
                      <Switch checked={p.alarm.enabled} onChange={(v) => alarm({ enabled: v })} label="Wake alarm" />
                    </Row>
                    {draft.mode === "custom" && kind === "first" && (
                      <>
                        <Row icon={<Hourglass size={16} />} color="var(--purple)" label="Wind down" sub="Before bed">
                          <select className="select-plain" value={p.windDownMinutes} onChange={(e) => plan({ windDownMinutes: Number(e.target.value) })} aria-label="Wind down">
                            {[15, 30, 45, 60, 90].map((m) => <option key={m} value={m}>{m} min</option>)}
                          </select>
                        </Row>
                        <Row icon={<Clock size={16} />} color="var(--gray)" label="New day starts at" sub="Late nights count toward the day before">
                          <select
                            className="select-plain"
                            value={draft.resetHour ?? -1}
                            onChange={(e) => setDraft({ ...draft, resetHour: Number(e.target.value) < 0 ? null : Number(e.target.value) })}
                            aria-label="New day starts at"
                          >
                            <option value={-1}>Auto · {String(autoReset).padStart(2, "0")}:00</option>
                            {[0, 1, 2, 3, 4, 5, 6].map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
                          </select>
                        </Row>
                      </>
                    )}
                  </>
                )}
              </ul>
            </>
          )}

          {draft && p && step === "routines" && (
            <>
              <h1>Routines</h1>
              <p className="wt__lead">A short list to tick through after waking and before bed. The Live Update walks you through it, step by step.</p>
              {!p.enabled && <p className="footnote">Turn on the Day planner on the previous step to use routines.</p>}
              {p.enabled && (
                <>
                  <ul className="group">
                    <Row icon={<Sunrise size={16} />} color="var(--yellow)" label="Morning routine" sub="After waking">
                      <Switch checked={p.morningRoutine} onChange={(v) => plan({ morningRoutine: v })} label="Morning routine" />
                    </Row>
                  </ul>
                  {p.morningRoutine && <RoutineSteps kind="morning" steps={draft.routineSteps.morning} onChange={(m) => setDraft({ ...draft, routineSteps: { ...draft.routineSteps, morning: m } })} />}
                  <ul className="group">
                    <Row icon={<Sunset size={16} />} color="var(--indigo)" label="Evening routine" sub="At wind-down">
                      <Switch checked={p.eveningRoutine} onChange={(v) => plan({ eveningRoutine: v })} label="Evening routine" />
                    </Row>
                  </ul>
                  {p.eveningRoutine && <RoutineSteps kind="evening" steps={draft.routineSteps.evening} onChange={(e) => setDraft({ ...draft, routineSteps: { ...draft.routineSteps, evening: e } })} />}
                </>
              )}
            </>
          )}

          {draft && p && step === "alarm" && (
            <>
              <h1>Wake alarm</h1>
              <p className="wt__lead">A real alarm at your wake time, over the lock screen. It rings even when nights are quiet.</p>
              {!p.enabled ? (
                <p className="footnote">Turn on the Day planner to use the wake alarm.</p>
              ) : (
                <ul className="group">
                  <Row icon={<AlarmClock size={16} />} color="var(--red)" label="Wake alarm">
                    <Switch checked={p.alarm.enabled} onChange={(v) => alarm({ enabled: v })} label="Wake alarm" />
                  </Row>
                  {p.alarm.enabled && (
                    <>
                      <Row icon={<Music size={16} />} color="var(--pink)" label="Sound" sub={p.alarm.soundTitle ?? "Default alarm sound"} onClick={android ? () => void pickSound() : undefined} />
                      <Row icon={<Timer size={16} />} color="var(--orange)" label="Snooze">
                        <select className="select-plain" value={p.alarm.snoozeMinutes} onChange={(e) => alarm({ snoozeMinutes: Number(e.target.value) })} aria-label="Snooze">
                          {[5, 9, 10, 15].map((m) => <option key={m} value={m}>{m} min</option>)}
                        </select>
                      </Row>
                      <Row icon={<Vibrate size={16} />} color="var(--teal)" label="Vibrate">
                        <Switch checked={p.alarm.vibrate} onChange={(v) => alarm({ vibrate: v })} label="Vibrate" />
                      </Row>
                      <Row icon={<Volume2 size={16} />} color="var(--green)" label="Gentle start" sub="Volume rises over 30 seconds">
                        <Switch checked={p.alarm.gradual} onChange={(v) => alarm({ gradual: v })} label="Gentle start" />
                      </Row>
                    </>
                  )}
                </ul>
              )}
            </>
          )}

          {draft && s && step === "island" && (
            <>
              <h1>The Live Update</h1>
              <p className="wt__lead">What's next, in your status bar and on the lock screen: a countdown to timed tasks, Done in one tap, and today a tap away.</p>
              <ul className="group">
                <Row icon={<Radio size={16} />} color="var(--tint)" label="Live Update">
                  <Switch checked={s.dailyCapsuleEnabled} onChange={(v) => set({ dailyCapsuleEnabled: v })} label="Live Update" />
                </Row>
                <Row icon={<Maximize size={16} />} color="var(--indigo)" label="Floating bubble" sub="Optional: a bubble on the screen edge">
                  <Switch checked={s.islandEnabled} onChange={(v) => set({ islandEnabled: v })} label="Floating bubble" />
                </Row>
                {s.islandEnabled && (
                  <>
                    <Row icon={<BellRing size={16} />} color="var(--orange)" label="Reminders in the bubble" sub="Opens with Done and Snooze">
                      <Switch checked={s.islandAlerts} onChange={(v) => set({ islandAlerts: v })} label="Reminders in the bubble" />
                    </Row>
                    <Row icon={<Maximize size={16} />} color="var(--gray)" label="Hide in full-screen apps">
                      <Switch checked={s.islandHideFullscreen} onChange={(v) => set({ islandHideFullscreen: v })} label="Hide in full-screen apps" />
                    </Row>
                    <Row icon={<Check size={16} />} color="var(--green)" label="Hide when all done">
                      <Switch checked={s.islandHideWhenDone} onChange={(v) => set({ islandHideWhenDone: v })} label="Hide when all done" />
                    </Row>
                    {p?.enabled && (
                      <Row icon={<Moon size={16} />} color="var(--indigo)" label="While you sleep">
                        <Segmented id="sleep" value={p.sleepIsland} options={[{ id: "moon", label: "Moon" }, { id: "hidden", label: "Hidden" }]} onChange={(v) => plan({ sleepIsland: v })} />
                      </Row>
                    )}
                  </>
                )}
              </ul>
            </>
          )}

          {draft && s && p && step === "notify" && (
            <>
              <h1>Notifications</h1>
              <p className="wt__lead">A brief in the morning, a check in the evening, and reminders at the times you set.</p>
              <ul className="group">
                <Row icon={<Sunrise size={16} />} color="var(--yellow)" label="Morning brief" sub="What's ahead today">
                  {s.briefEnabled && <TimeSelect value={s.briefTime} onChange={(v) => set({ briefTime: v })} label="Morning brief time" />}
                  <Switch checked={s.briefEnabled} onChange={(v) => set({ briefEnabled: v })} label="Morning brief" />
                </Row>
                <Row icon={<Sunset size={16} />} color="var(--indigo)" label="Plan tomorrow" sub="End of day: what's left and what's next">
                  {s.checkEnabled && <TimeSelect value={s.checkTime} onChange={(v) => set({ checkTime: v })} label="Plan tomorrow time" />}
                  <Switch checked={s.checkEnabled} onChange={(v) => set({ checkEnabled: v })} label="Plan tomorrow" />
                </Row>
                <Row icon={<Bell size={16} />} color="var(--red)" label="Reminders" sub="At a task's time">
                  <Switch checked={s.remindersEnabled} onChange={(v) => set({ remindersEnabled: v })} label="Reminders" />
                </Row>
                <Row icon={<Clock size={16} />} color="var(--orange)" label="End-of-day nudge" sub="If tasks are still open">
                  {s.eodWarningEnabled && (
                    <select className="select-plain" value={s.eodWarningHours} onChange={(e) => set({ eodWarningHours: Number(e.target.value) })} aria-label="Hours before the day ends">
                      {[1, 2, 3, 4, 6].map((h) => <option key={h} value={h}>{h} h before</option>)}
                    </select>
                  )}
                  <Switch checked={s.eodWarningEnabled} onChange={(v) => set({ eodWarningEnabled: v })} label="End-of-day nudge" />
                </Row>
                {p.enabled && (
                  <Row icon={<BedDouble size={16} />} color="var(--purple)" label="Quiet at night" sub="Reminders wait until you're up">
                    <Switch checked={p.quietAtNight} onChange={(v) => plan({ quietAtNight: v })} label="Quiet at night" />
                  </Row>
                )}
              </ul>
            </>
          )}

          {draft && s && (step === "palette" || step === "feel") && (
            <>
              <h1>Your colours</h1>
              <p className="wt__lead">Pick a palette. The Live Update panel follows it too.</p>
              <ul className="group">
                <Row icon={<Moon size={16} />} color="var(--indigo)" label="Theme">
                  <Segmented id="theme" value={s.theme} options={THEMES} onChange={(v) => set({ theme: v })} />
                </Row>
                <li>
                  <div className="palettes" role="radiogroup" aria-label="Palette">
                    {PALETTES.filter((x) => x.id !== "system" || capsule?.systemColors).map((x) => {
                      const t = paletteTokens(x.id, theme, x.id === "system" ? capsule?.systemColors : null);
                      const on = s.palette === x.id;
                      return (
                        <button key={x.id} type="button" role="radio" aria-checked={on} className={`palette${on ? " palette--on" : ""}`} onClick={() => (haptic("selection"), set({ palette: x.id }))}>
                          <span className="palette__swatch" style={{ background: t.surface, borderColor: t.line }}>
                            <span style={{ background: t.panel }} />
                            <span style={{ background: t.accent }} />
                          </span>
                          <span className="palette__name">{x.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </li>
                {step === "feel" && (
                  <>
                    <Row icon={<Vibrate size={16} />} color="var(--pink)" label="Haptics">
                      <Switch checked={s.hapticsEnabled} onChange={(v) => set({ hapticsEnabled: v })} label="Haptics" />
                    </Row>
                    <Row icon={<Volume2 size={16} />} color="var(--teal)" label="Sounds">
                      <Switch checked={s.soundsEnabled} onChange={(v) => set({ soundsEnabled: v })} label="Sounds" />
                    </Row>
                  </>
                )}
              </ul>
            </>
          )}

          {draft && p && step === "perms" && (
            <>
              <h1>A few permissions</h1>
              <p className="wt__lead">{android ? "So the Live Update shows in your status bar and reminders and alarms arrive on time." : "On Android, Quests asks for a few permissions here. Nothing to do in the browser."}</p>
              {android && (
                <ul className="group">
                  {s?.islandEnabled && (
                    <PermRow title="Floating bubble" sub="Allow “Display over other apps”" ok={!!capsule?.overlayAllowed} onClick={() => onOpenOverlay?.()} />
                  )}
                  {kind === "first" && capsule?.batteryUnrestricted !== undefined && (
                    <PermRow title="Keep it running" sub="App info → Battery → Unrestricted" ok={capsule.batteryUnrestricted} onClick={() => onKeepRunning?.()} />
                  )}
                  <PermRow title="Notifications" sub="The Live Update and reminders" ok={!!capsule?.notificationsEnabled} onClick={() => onRequestNotifications?.()} />
                  {sdk >= 36 && (
                    <PermRow title="Live Updates" sub="What's next, next to the clock" ok={!!capsule?.promotedNotificationsEnabled} onClick={() => onOpenLiveUpdates?.()} />
                  )}
                  {sdk >= 31 && (
                    <PermRow
                      title="Alarms & reminders"
                      sub={p.enabled && p.alarm.enabled ? "So your alarm and reminders are on the minute" : "So reminders fire on the minute"}
                      ok={!!capsule?.exactAlarmsAllowed}
                      onClick={() => onOpenExactAlarms?.()}
                    />
                  )}
                  {p.enabled && p.alarm.enabled && sdk >= 34 && capsule?.fullScreenAllowed !== undefined && (
                    <PermRow title="Full-screen alarm" sub="Shows the alarm over the lock screen" ok={!!capsule.fullScreenAllowed} onClick={() => capsuleApi.openFullScreenSettings()} />
                  )}
                </ul>
              )}
              <p className="footnote">You can change these later in Settings.</p>
            </>
          )}
        </motion.div>
      </AnimatePresence>

      {draft && (
        <div className="wt__foot">
          <motion.button type="button" className="btn-primary" onClick={next} whileTap={{ scale: 0.97 }}>
            {last ? (kind === "planner" ? "Done" : "Start") : "Continue"}
          </motion.button>
        </div>
      )}
    </div>
  );
}
