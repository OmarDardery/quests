import { CheckCheck, Flame, Gift, Lock, Shield, Zap } from "lucide-react";
import { DayProgress } from "../engine";
import { formatDuration, nextResetAt } from "../engine/dates";
import { AppState } from "../types/quests";

interface Props {
  state: AppState;
  progress: DayProgress;
  now: Date;
  onOpenCrate: (threshold: number) => void;
  onReserve: () => void;
}

export function DayHero({ state, progress, now, onOpenCrate, onReserve }: Props) {
  const p = state.profile;
  const cleared = !progress.restDay && progress.percent >= 100;
  const resetIn = formatDuration(nextResetAt(now, state.settings.dailyResetHour).getTime() - now.getTime());
  const dateLabel = now.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
  const canReserve = p.encounterPoints > 0 && !progress.restDay && progress.percent < 100;

  return (
    <section className="hero" data-cleared={cleared} aria-label="Today's contract">
      <div className="hero__top">
        <div>
          <div className="eyebrow">Contract · {dateLabel}</div>
          <div className="hero__pct">
            <b className="num">{progress.restDay ? "—" : progress.percent}</b>
            {!progress.restDay && <span>%</span>}
          </div>
        </div>
        <div className="streak">
          <span className="streak__flame" data-zero={p.streakDays === 0} title="Day streak">
            <Flame size={17} fill="currentColor" /> {p.streakDays}
          </span>
          <span className="shields" aria-label={`${p.streakShields} of 3 streak shields`}>
            {[0, 1, 2].map((i) => (
              <Shield key={i} size={14} fill={i < p.streakShields ? "currentColor" : "none"} data-empty={i >= p.streakShields} />
            ))}
          </span>
        </div>
      </div>

      <div className="hero__status">
        {progress.restDay ? (
          <span>
            <strong>Day off.</strong> Nothing scheduled — your streak is safe.
          </span>
        ) : cleared ? (
          <span>
            <strong>Day cleared.</strong> Streak locks in at reset.
          </span>
        ) : (
          <span>
            <strong>{progress.remaining}</strong> mission{progress.remaining === 1 ? "" : "s"} left
          </span>
        )}
        <span className="faint">·</span>
        <span>resets in {resetIn}</span>
      </div>

      {!progress.restDay && (
        <div className="track">
          <div className="track__bar" aria-hidden>
            {[0, 1, 2, 3, 4].map((i) => {
              const fill = Math.max(0, Math.min(1, (progress.percent - i * 20) / 20));
              return (
                <div className="track__seg" key={i}>
                  <i style={{ transform: `scaleX(${fill})` }} />
                </div>
              );
            })}
          </div>
          <div className="crates">
            {state.dailyChests.map((c) => {
              const ready = !c.claimed && progress.percent >= c.threshold;
              const st = c.claimed ? "open" : ready ? "ready" : "locked";
              return (
                <button
                  key={c.threshold}
                  type="button"
                  className="crate"
                  data-state={st}
                  disabled={!ready}
                  onClick={() => onOpenCrate(c.threshold)}
                  aria-label={`${c.tier} at ${c.threshold}%: ${st === "open" ? "opened" : ready ? "ready to open" : "locked"}`}
                >
                  {st === "open" ? <CheckCheck size={16} /> : ready ? <Gift size={17} /> : <Lock size={14} />}
                  <span className="crate__pct">{c.threshold}%</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {canReserve && (
        <button type="button" className="btn btn--sm btn--quiet" style={{ marginTop: 6, paddingLeft: 0 }} onClick={onReserve}>
          <Zap size={14} color="var(--gold)" /> Deploy Reserve (+25%) · {p.encounterPoints} left
        </button>
      )}
    </section>
  );
}
