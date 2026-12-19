import { CalendarOff, ChevronDown, Flame, Moon, Plus, Settings, Shield } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { ProgressRing } from "../components/ProgressRing";
import { TaskRow } from "../components/TaskRow";
import { actions, byTime, disruptionLabel, disruptionOn, extraDoneToday, isDoneOn, overdue, poolFor } from "../engine";
import { DisruptSheet } from "../components/DisruptSheet";
import { Dial } from "../components/Dial";
import { Sheet } from "../components/Sheet";
import { arcWindow, dialFor, fullWindow } from "../engine/dial";
import { dismissPlannerCard } from "../engine/setup";
import { MAX_SHIELDS } from "../engine/seed";
import { longDate } from "../lib/format";
import { haptic } from "../lib/haptics";
import { ViewCtx } from "./shared";

export function TodayView(ctx: ViewCtx & { onSettings: () => void; onPlannerSetup: () => void }) {
  const { app, today, lists, toggle, open, remove, add } = ctx;
  const state = app.state!;
  const [showDone, setShowDone] = useState(false);
  const [disrupting, setDisrupting] = useState(false);
  const [dialOpen, setDialOpen] = useState(false);
  const planner = state.settings.planner.enabled;
  const disruption = disruptionOn(state, today);
  const pool = poolFor(state, today).sort(byTime);
  const openTasks = pool.filter((t) => !isDoneOn(t, today));
  const doneTasks = [...pool.filter((t) => isDoneOn(t, today)), ...extraDoneToday(state, app.now)];
  const late = overdue(state, app.now);
  const p = app.progress!;
  const listOf = (id: string | null) => (id ? lists.get(id) ?? null : null);
  const row = (t: (typeof pool)[number], extra: { overdue?: boolean; showDate?: boolean } = {}) => (
    <TaskRow
      key={t.id}
      task={t}
      done={isDoneOn(t, today) || (!t.repeat && !!t.completedAt)}
      today={today}
      list={listOf(t.listId)}
      onToggle={() => toggle(t)}
      onOpen={() => open(t)}
      onDelete={() => remove(t)}
      {...extra}
    />
  );

  const cleared = !p.restDay && p.remaining === 0;
  const shields = state.profile.streakShields;
  const nowMs = Math.floor(app.now.getTime() / 60_000) * 60_000;
  const arc = dialFor(state, nowMs, arcWindow(nowMs).from, arcWindow(nowMs).to);
  const full = dialFor(state, nowMs, fullWindow(nowMs).from, fullWindow(nowMs).to);
  const expand = () => (haptic("light"), setDialOpen(true));
  const openTask = (id: string) => {
    const t = state.tasks.find((x) => x.id === id);
    if (t) (setDialOpen(false), open(t));
  };

  return (
    <>
      <div className="page-top">
        <span className="eyebrow">{longDate(today)}</span>
        <button type="button" className="icon-btn icon-btn--fill" aria-label="Settings" onClick={() => (haptic("light"), ctx.onSettings())}>
          <Settings size={20} />
        </button>
      </div>
      <h1 className="large-title">Today</h1>

      <motion.section className="summary" layout>
        <div className="summary__ring">
          <ProgressRing value={p.restDay ? 0 : p.percent / 100} color={cleared ? "var(--green)" : "var(--tint)"} />
          <span className="summary__pct">{p.restDay ? "–" : `${p.percent}%`}</span>
        </div>
        <div className="summary__text">
          <b>{p.restDay ? "Nothing due" : cleared ? "All done" : `${p.remaining} left`}</b>
          <span>{p.restDay ? "Your streak is safe today" : `${p.done} of ${p.total} done`}</span>
        </div>
        <div className="summary__streak" aria-label={`Streak ${state.profile.streakDays} days, ${shields} shields`}>
          <span className="streak">
            <Flame size={16} /> {state.profile.streakDays}
          </span>
          <span className="shields">
            {Array.from({ length: MAX_SHIELDS }, (_, i) => (
              <Shield key={i} size={11} fill={i < shields ? "currentColor" : "none"} data-on={i < shields} />
            ))}
          </span>
        </div>
      </motion.section>

      <motion.div
        className="dial-card"
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.05, bottom: 0.4 }}
        onDragEnd={(_, info) => info.offset.y > 36 && expand()}
        layout
      >
        <Dial variant="arc" model={arc} onOpen={openTask} onExpand={expand} />
      </motion.div>
      <Sheet open={dialOpen} onClose={() => setDialOpen(false)} label="Your day" header={{ title: "Your day" }}>
        <div className="dial-sheet">
          <Dial
            variant="full"
            model={full}
            onOpen={openTask}
            onSleepTime={(which, time) =>
              app.act((s, now) => actions.setSleepTime(s, now, which, time), { toast: `${which === "wake" ? "Wake" : "Bed"} ${time}` })
            }
          />
          {planner && (
            <div className="dial-legend" aria-hidden>
              <span><i className="dial-key dial-key--sleep" />Sleep</span>
              <span><i className="dial-key dial-key--morning" />Morning</span>
              <span><i className="dial-key dial-key--evening" />Evening</span>
              <span className="dial-legend__hint">Drag ☀ or ☾ to change today's times</span>
            </div>
          )}
        </div>
      </Sheet>

      <AnimatePresence initial={false}>
        {!planner && state.settings.plannerCard === "show" && (
          <motion.section key="planner-card" className="planner-card" layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0, marginBottom: 0 }}>
            <span className="tile-icon" style={{ background: "var(--indigo)" }}><Moon size={18} /></span>
            <div className="planner-card__text">
              <b>New: Day planner</b>
              <span>Wake and bed times, a wake alarm and routines. Nothing changes until you set it up.</span>
              <div className="planner-card__actions">
                <button type="button" className="btn-small" onClick={() => (haptic("light"), ctx.onPlannerSetup())}>Set up</button>
                <button type="button" className="link" onClick={() => (haptic("selection"), app.act((s) => dismissPlannerCard(s)))}>Not now</button>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {planner && (
        <AnimatePresence initial={false} mode="popLayout">
          {disruption ? (
            <motion.div key="card" className="disrupt-card" layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
              <CalendarOff size={18} />
              <span className="disrupt-card__text">{disruptionLabel(disruption)}</span>
              <button type="button" className="disrupt-card__undo" onClick={() => (haptic("selection"), app.act((s, now) => actions.undoDisruption(s, now), { toast: "Back to normal" }))}>
                Undo
              </button>
            </motion.div>
          ) : (
            <motion.button key="btn" type="button" className="disrupt-btn" layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => (haptic("light"), setDisrupting(true))}>
              <CalendarOff size={16} /> Disrupt today
            </motion.button>
          )}
        </AnimatePresence>
      )}
      <DisruptSheet
        open={disrupting}
        onClose={() => setDisrupting(false)}
        onPick={(d) => {
          setDisrupting(false);
          app.act((s, now) => actions.disrupt(s, now, d));
        }}
      />

      {late.length > 0 && (
        <>
          <p className="group-title tone-red">Overdue</p>
          <ul className="group">
            <AnimatePresence initial={false}>{late.map((t) => row(t, { overdue: true, showDate: true }))}</AnimatePresence>
          </ul>
        </>
      )}

      {openTasks.length > 0 && (
        <>
          {late.length > 0 && <p className="group-title">Today</p>}
          <ul className="group">
            <AnimatePresence initial={false}>{openTasks.map((t) => row(t))}</AnimatePresence>
          </ul>
        </>
      )}

      {openTasks.length === 0 && (
        <motion.div className="empty" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 26 }}>
          {cleared ? (
            <>
              <motion.div className="empty__badge" initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 400, damping: 15, delay: 0.1 }}>
                <svg viewBox="0 0 24 24" width="34" height="34"><path d="M6 12.5l4 4 8-9" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /></svg>
              </motion.div>
              <h3>All done for today</h3>
              <p>Enjoy the rest of your day.</p>
            </>
          ) : (
            <>
              <h3>Nothing due today</h3>
              <p>Add something, or enjoy the quiet.</p>
              <button type="button" className="btn-small" onClick={() => add({ date: today, listId: null })}>
                <Plus size={16} /> Add a task
              </button>
            </>
          )}
        </motion.div>
      )}

      {doneTasks.length > 0 && (
        <>
          <button type="button" className="disclosure" aria-expanded={showDone} onClick={() => (haptic("selection"), setShowDone((v) => !v))}>
            <span>Completed · {doneTasks.length}</span>
            <motion.span animate={{ rotate: showDone ? 180 : 0 }}>
              <ChevronDown size={18} />
            </motion.span>
          </button>
          <AnimatePresence initial={false}>
            {showDone && (
              <motion.ul className="group" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
                <AnimatePresence initial={false}>{doneTasks.map((t) => row(t))}</AnimatePresence>
              </motion.ul>
            )}
          </AnimatePresence>
        </>
      )}
    </>
  );
}
