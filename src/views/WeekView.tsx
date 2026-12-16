import { Award, CheckCheck, Gift, Lock, Pencil, Plus, Repeat, Target } from "lucide-react";
import { MissionCard } from "../components/MissionCard";
import { Stars } from "../components/Sheet";
import { actions, describeRepeat } from "../engine";
import { formatDuration, nextWeeklyResetAt } from "../engine/dates";
import { SEASON_MAX, SEASON_XP_PER_LEVEL } from "../engine/rewards";
import { ViewCtx } from "./shared";

const SLOT_LABEL = { morning: "Morning", afternoon: "Afternoon", evening: "Evening", anytime: "Anytime" } as const;

export function WeekView(ctx: ViewCtx) {
  const { game, missionHandlers } = ctx;
  const state = game.state!;
  const now = game.now;
  const p = state.profile;
  const weeklies = state.quests.filter((q) => q.kind === "weekly");
  const routines = state.quests.filter((q) => q.kind === "daily");
  const pts = state.weeklyActivityPoints;
  const resetIn = formatDuration(nextWeeklyResetAt(now, state.settings.dailyResetHour, state.settings.weeklyResetWeekday).getTime() - now.getTime());
  const readyTiers = Array.from({ length: p.seasonLevel }, (_, i) => i + 1).filter((l) => !p.claimedSeasonLevels.includes(l));

  return (
    <>
      <div className="page-title">
        <h1>This week</h1>
        <span className="faint" style={{ fontSize: 13 }}>
          resets in {resetIn}
        </span>
      </div>

      <section className="hero" aria-label="Weekly progress">
        <div className="eyebrow">Weekly ops</div>
        <div className="hero__pct">
          <b className="num">{pts}</b>
          <span>/ 500</span>
        </div>
        <div className="hero__status">Weekly missions fill this bar. Every 125 opens a box.</div>
        <div className="track">
          <div className="track__bar" style={{ gridTemplateColumns: "repeat(4, 1fr)" }} aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <div className="track__seg" key={i}>
                <i style={{ transform: `scaleX(${Math.max(0, Math.min(1, (pts - i * 125) / 125))})` }} />
              </div>
            ))}
          </div>
          <div className="crates" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
            {state.weeklyChests.map((c) => {
              const ready = !c.claimed && pts >= c.threshold;
              const st = c.claimed ? "open" : ready ? "ready" : "locked";
              return (
                <button
                  key={c.threshold}
                  type="button"
                  className="crate"
                  data-state={st}
                  disabled={!ready}
                  onClick={() => game.act((s, n) => actions.claimChest(s, n, true, c.threshold), { present: "chest", chestTier: c.threshold === 500 ? 5 : 4 })}
                  aria-label={`${c.tier}: ${st}`}
                >
                  {st === "open" ? <CheckCheck size={16} /> : ready ? <Gift size={17} /> : <Lock size={14} />}
                  <span className="crate__pct">{c.threshold}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="sec">
        <span className="sec__title">
          <Target size={14} /> Weekly missions <span className="sec__count">{weeklies.length}</span>
        </span>
        <button type="button" className="btn btn--sm" onClick={() => ctx.openMission(null, { kind: "weekly" })}>
          <Plus size={14} /> Add
        </button>
      </div>
      {weeklies.length ? (
        <div className="stack">
          {weeklies.map((q) => (
            <MissionCard key={q.id} quest={q} now={now} resetHour={state.settings.dailyResetHour} {...missionHandlers} />
          ))}
        </div>
      ) : (
        <div className="empty">
          <Target size={26} />
          <h3>No weekly goals</h3>
          <p>Set a bigger target for the week — "4 workouts", "finish the report".</p>
        </div>
      )}

      <div className="sec">
        <span className="sec__title">
          <Award size={14} /> Season pass <span className="sec__count">Tier {p.seasonLevel}/{SEASON_MAX}</span>
        </span>
        {readyTiers.length > 0 && <span className="chip chip--gold">{readyTiers.length} ready</span>}
      </div>
      <div className="card" style={{ padding: 14 }}>
        <div className="spread" style={{ fontSize: 12.5 }}>
          <span className="muted">Season XP from every mission, crate and focus run</span>
          <span className="num faint">
            {p.seasonXp}/{SEASON_XP_PER_LEVEL}
          </span>
        </div>
        <div className="meter" style={{ margin: "8px 0 12px" }}>
          <i style={{ width: `${(p.seasonXp / SEASON_XP_PER_LEVEL) * 100}%` }} />
        </div>
        <div className="season">
          {Array.from({ length: SEASON_MAX }, (_, i) => i + 1).map((lv) => {
            const claimed = p.claimedSeasonLevels.includes(lv);
            const ready = lv <= p.seasonLevel && !claimed;
            const reward = lv % 10 === 0 ? "Shield" : lv % 5 === 0 ? "Ticket" : `${25 + lv * 3}`;
            return (
              <button
                key={lv}
                type="button"
                className="tier"
                data-state={claimed ? "claimed" : ready ? "ready" : "locked"}
                disabled={!ready}
                onClick={() => game.act((s, n) => actions.claimSeasonTier(s, n, lv), { present: "reward" })}
                aria-label={`Tier ${lv}, ${reward}, ${claimed ? "claimed" : ready ? "ready" : "locked"}`}
              >
                <b>{lv}</b>
                {reward}
              </button>
            );
          })}
        </div>
      </div>

      <div className="sec">
        <span className="sec__title">
          <Repeat size={14} /> Routine roster <span className="sec__count">{routines.length}</span>
        </span>
        <button type="button" className="btn btn--sm" onClick={() => ctx.openMission(null, { kind: "daily" })}>
          <Plus size={14} /> Add
        </button>
      </div>
      <div className="list">
        {routines.length === 0 && (
          <div className="list__row">
            <span className="list__label faint">No routines yet.</span>
          </div>
        )}
        {routines.map((q) => (
          <button key={q.id} type="button" className="list__row" onClick={() => ctx.openMission(q)}>
            <span className="list__label">
              {q.title}
              <span className="list__hint">
                {describeRepeat(q)} · {SLOT_LABEL[q.slot]}
                {q.reminderTime ? ` · ${q.reminderTime}` : ""}
              </span>
            </span>
            <Stars n={q.rarity} size={10} />
            <Pencil size={14} />
          </button>
        ))}
      </div>
    </>
  );
}
