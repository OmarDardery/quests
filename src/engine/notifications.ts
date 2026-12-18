import { AppState, DailyCapsule, NotificationSchedule, ScheduledNotice, Task } from "../types/quests";
import { addDays, cycleDay, formatDuration, nextResetAt, parseDay } from "./dates";
import { DayProgress, isDone, points, poolFor, progressFor } from "./progress";

const HOUR = 3_600_000;
const HORIZON = 48 * HOUR;

function shortLeft(ms: number): string {
  return ms < HOUR ? `${Math.max(1, Math.round(ms / 60_000))}m` : `${Math.floor(ms / HOUR)}h`;
}

/** Wall-clock instant of HH:MM within a cycle day (times before the reset hour fall on the next calendar day). */
function instantInCycle(day: string, hhmm: string, resetHour: number): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  const d = parseDay(day);
  if (h < resetHour) d.setDate(d.getDate() + 1);
  d.setHours(h, min, 0, 0);
  return d.getTime();
}

const plural = (n: number) => `${n} task${n === 1 ? "" : "s"}`;

function capsuleFor(state: AppState, p: DayProgress, msLeft: number): DailyCapsule {
  const cleared = !p.restDay && p.percent >= 100;
  const chipText = p.restDay ? "DAY OFF" : cleared ? "ALL DONE" : `${p.remaining} left · ${shortLeft(msLeft)}`;
  const title = p.restDay ? "Day off · nothing scheduled" : cleared ? "All done · 100%" : `Today · ${p.percent}%`;
  const body = p.restDay || cleared
    ? `Resets in ${formatDuration(msLeft)}`
    : `${plural(p.remaining)} left · resets in ${formatDuration(msLeft)}`;
  return {
    percent: p.percent,
    remaining: p.remaining,
    total: p.total,
    chipText,
    title,
    body,
    streakDays: state.profile.streakDays,
  };
}

function reminderFor(t: Task, day: string, resetHour: number): ScheduledNotice | null {
  if (!t.reminderTime) return null;
  const at = instantInCycle(day, t.reminderTime, resetHour);
  if (at === null) return null;
  return {
    id: `${t.id}@${day}`,
    atMillis: at,
    title: t.title,
    body: t.kind === "todo" ? "Due today" : "Scheduled for today",
  };
}

export function buildSchedule(state: AppState, now: Date): NotificationSchedule {
  const { dailyResetHour: resetHour, dailyCapsuleEnabled, remindersEnabled, eodWarningEnabled, eodWarningHours } = state.settings;
  const today = cycleDay(now, resetHour);
  const tomorrow = addDays(today, 1);
  const reset = nextResetAt(now, resetHour).getTime();
  const msLeft = reset - now.getTime();
  const nowMs = now.getTime();

  const p = progressFor(state, today);

  const tomorrowPool = poolFor(state, tomorrow);
  const tomorrowProgress: DayProgress = {
    earned: 0,
    total: tomorrowPool.reduce((s, t) => s + points(t), 0),
    percent: 0,
    remaining: tomorrowPool.length,
    restDay: tomorrowPool.length === 0,
  };

  let nextDayCapsule: DailyCapsule | null = null;
  if (dailyCapsuleEnabled) {
    const c = capsuleFor(state, tomorrowProgress, 24 * HOUR);
    nextDayCapsule = {
      ...c,
      chipText: tomorrowProgress.restDay ? "DAY OFF" : `${tomorrowProgress.remaining} left`,
      title: tomorrowProgress.restDay ? "Day off · nothing scheduled" : "New day · 0%",
      body: tomorrowProgress.restDay
        ? "Nothing scheduled. Your streak is safe."
        : `${plural(tomorrowProgress.remaining)} today`,
    };
  }

  const reminders: ScheduledNotice[] = [];
  if (remindersEnabled) {
    for (const q of poolFor(state, today)) {
      if (isDone(q)) continue;
      const r = reminderFor(q, today, resetHour);
      if (r && r.atMillis > nowMs) reminders.push(r);
    }
    for (const q of tomorrowPool) {
      if (q.kind === "routine" || !isDone(q)) {
        const r = reminderFor(q, tomorrow, resetHour);
        if (r && r.atMillis > nowMs && r.atMillis - nowMs <= HORIZON) reminders.push(r);
      }
    }
  }

  let eodWarning: ScheduledNotice | null = null;
  if (eodWarningEnabled) {
    const warnMs = eodWarningHours * HOUR;
    if (!p.restDay && p.percent < 100 && reset - warnMs > nowMs) {
      eodWarning = {
        id: `eod@${today}`,
        atMillis: reset - warnMs,
        title: `Day ends in ${eodWarningHours}h`,
        body: `${plural(p.remaining)} left today${state.profile.streakDays > 0 ? ` · ${state.profile.streakDays}-day streak at stake` : ""}`,
      };
    }
    if (!tomorrowProgress.restDay) {
      reminders.push({
        id: `eod@${tomorrow}`,
        atMillis: reset + 24 * HOUR - warnMs,
        title: `Day ends in ${eodWarningHours}h`,
        body: `${plural(tomorrowProgress.remaining)} left today`,
      });
    }
  }

  reminders.sort((a, b) => a.atMillis - b.atMillis);

  return {
    capsule: dailyCapsuleEnabled ? capsuleFor(state, p, msLeft) : null,
    reminders,
    eodWarning,
    resetAtMillis: reset,
    nextDayCapsule,
  };
}
