import { Flame, Shield } from "lucide-react";
import { DayProgress } from "../engine";
import { formatDuration, nextResetAt } from "../engine/dates";
import { AppState } from "../types/quests";

interface Props {
  state: AppState;
  progress: DayProgress;
  now: Date;
}

/** The one navy panel on Today: date, percent done, tasks left, reset countdown and streak. */
export function TodayHeader({ state, progress, now }: Props) {
  const p = state.profile;
  const done = !progress.restDay && progress.percent >= 100;
  const resetIn = formatDuration(nextResetAt(now, state.settings.dailyResetHour).getTime() - now.getTime());
  const date = now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  return (
    <section className="panel today-head" aria-label="Today's progress">
      <div className="spread">
        <span className="label">{date}</span>
        <span className="streak" title="Streak">
          <Flame size={15} aria-hidden />
          <span className="num">{p.streakDays}</span>
          <span className="shields" aria-label={`${p.streakShields} of 3 shields`}>
            {[0, 1, 2].map((i) => (
              <Shield key={i} size={13} fill={i < p.streakShields ? "currentColor" : "none"} data-on={i < p.streakShields} aria-hidden />
            ))}
          </span>
        </span>
      </div>

      <div className="today-head__pct" data-done={done}>
        <b>{progress.restDay ? "Day off" : progress.percent}</b>
        {!progress.restDay && <span>%</span>}
      </div>

      {!progress.restDay && (
        <div className="bar" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Today's progress">
          <i style={{ transform: `scaleX(${progress.percent / 100})` }} />
        </div>
      )}

      <div className="today-head__status label">
        {progress.restDay ? (
          <span>Nothing scheduled · streak safe</span>
        ) : done ? (
          <span>All done · streak +1 at reset</span>
        ) : (
          <span>
            {progress.remaining} left
          </span>
        )}
        <span>Resets in {resetIn}</span>
      </div>
    </section>
  );
}
