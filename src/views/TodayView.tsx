import { Brain, CalendarCheck, ChevronDown, Coffee, MessageSquareText, Moon, Skull, Sun, Sunrise, Sunset } from "lucide-react";
import { useState } from "react";
import { DayHero } from "../components/DayHero";
import { MissionCard } from "../components/MissionCard";
import { QuickAdd } from "../components/QuickAdd";
import { WeekStrip } from "../components/WeekStrip";
import { actions, bounties, todayPool } from "../engine";
import { Quest, Slot } from "../types/quests";
import { ViewCtx } from "./shared";

const SLOTS: { id: Slot; label: string; Icon: typeof Sun }[] = [
  { id: "morning", label: "Morning", Icon: Sunrise },
  { id: "afternoon", label: "Afternoon", Icon: Sun },
  { id: "evening", label: "Evening", Icon: Sunset },
  { id: "anytime", label: "Anytime", Icon: Moon },
];

export function TodayView(ctx: ViewCtx) {
  const { game, missionHandlers, today } = ctx;
  const state = game.state!;
  const progress = game.progress!;
  const now = game.now;
  const [showDone, setShowDone] = useState(false);

  const pool = todayPool(state, now);
  const pending = pool.filter((q) => !q.claimedAt);
  const done = pool.filter((q) => q.claimedAt);
  const wanted = bounties(state, now);
  const checkInReady = state.profile.lastCheckInCycle !== today;
  const resetHour = state.settings.dailyResetHour;

  const card = (q: Quest) => <MissionCard key={q.id} quest={q} now={now} resetHour={resetHour} {...missionHandlers} />;

  return (
    <>
      <DayHero
        state={state}
        progress={progress}
        now={now}
        onOpenCrate={(t) =>
          game.act((s, n) => actions.claimChest(s, n, false, t), { present: "chest", chestTier: t === 100 ? 5 : t >= 60 ? 4 : 3 })
        }
        onReserve={() => game.act(actions.redeemReserve, { toast: "Reserve deployed · +25% today" })}
      />

      <WeekStrip state={state} now={now} todayPercent={progress.percent} />

      <QuickAdd
        onAdd={(title, kind) => !!game.act((s, n) => actions.quickAdd(s, n, title, kind), { toast: kind === "side" ? "Job added for today" : "Routine added · every day" })}
      />

      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn btn--sm" style={{ flex: 1 }} onClick={() => ctx.openAi({ mode: "dump" })}>
          <Brain size={15} color="var(--accent)" /> Brain dump with AI
        </button>
        <button type="button" className="btn btn--sm" style={{ flex: 1 }} onClick={() => ctx.openAi({ mode: "debrief" })}>
          <MessageSquareText size={15} color="var(--accent)" /> Daily debrief
        </button>
      </div>

      {checkInReady && (
        <button type="button" className="tile" style={{ textAlign: "left" }} onClick={() => game.act(actions.claimCheckIn, { present: "reward" })}>
          <span className="tile__icon">
            <CalendarCheck size={19} />
          </span>
          <span className="tile__body">
            <span className="tile__title">Daily check-in</span>
            <span className="tile__sub" style={{ display: "block" }}>
              Day {(state.profile.checkInDay % 7) + 1} of 7 · tap to collect
            </span>
          </span>
          <span className="chip chip--accent">Collect</span>
        </button>
      )}

      {wanted.length > 0 && (
        <>
          <div className="sec">
            <span className="sec__title" style={{ color: "var(--danger)" }}>
              <Skull size={14} color="var(--danger)" /> Bounties <span className="sec__count">{wanted.length}</span>
            </span>
            <span className="faint" style={{ fontSize: 12 }}>Overdue · ×1.5 payout</span>
          </div>
          <div className="stack">{wanted.map(card)}</div>
        </>
      )}

      {pool.length === 0 && wanted.length === 0 && (
        <div className="empty">
          <Coffee size={28} />
          <h3>{state.quests.some((q) => q.kind === "daily") ? "Day off" : "No missions yet"}</h3>
          <p>
            {state.quests.some((q) => q.kind === "daily")
              ? "Nothing's scheduled today. Add a job above if you want one, or enjoy the break — your streak is safe."
              : "Add a job or routine above, or brain-dump everything and let AI build your board."}
          </p>
        </div>
      )}

      {SLOTS.map(({ id, label, Icon }) => {
        const items = pending.filter((q) => (q.slot ?? "anytime") === id);
        if (!items.length) return null;
        return (
          <section key={id} className="stack" aria-label={label}>
            <div className="sec">
              <span className="sec__title">
                <Icon size={14} /> {label} <span className="sec__count">{items.length}</span>
              </span>
            </div>
            {items.map(card)}
          </section>
        );
      })}

      {pending.length === 0 && pool.length > 0 && (
        <div className="empty" style={{ borderColor: "color-mix(in srgb, var(--ok) 40%, transparent)" }}>
          <h3 style={{ color: "var(--ok)" }}>Contract complete</h3>
          <p>Every mission today is done. Open your crates, then go enjoy it.</p>
        </div>
      )}

      {done.length > 0 && (
        <>
          <button type="button" className="done-toggle" onClick={() => setShowDone((v) => !v)} aria-expanded={showDone}>
            Passed today ({done.length}) <ChevronDown size={15} style={{ transform: showDone ? "rotate(180deg)" : undefined }} />
          </button>
          {showDone && <div className="stack">{done.map(card)}</div>}
        </>
      )}
    </>
  );
}
