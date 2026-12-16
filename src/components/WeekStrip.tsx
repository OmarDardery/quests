import { addDays, cycleDay, dayOfWeekMon0 } from "../engine/dates";
import { AppState } from "../types/quests";

const NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function WeekStrip({ state, now, todayPercent }: { state: AppState; now: Date; todayPercent: number }) {
  const today = cycleDay(now, state.settings.dailyResetHour);
  const monday = addDays(today, -dayOfWeekMon0(today));
  const byDay = new Map(state.history.map((h) => [h.cycleDate, h.activityPoints]));
  return (
    <div className="week" role="list" aria-label="This week">
      {NAMES.map((name, i) => {
        const day = addDays(monday, i);
        const pct = day === today ? todayPercent : byDay.get(day);
        const st =
          day > today ? "future" : pct === undefined ? (day === today ? "partial" : "none") : pct >= 100 ? "cleared" : pct > 0 ? "partial" : day < today ? "missed" : "none";
        return (
          <div key={day} className="day" role="listitem" data-today={day === today} data-state={st} aria-label={`${name} ${st}`}>
            <span className="day__name">{name}</span>
            <span className="day__num">{Number(day.slice(8))}</span>
            <span className="day__mark" />
          </div>
        );
      })}
    </div>
  );
}
