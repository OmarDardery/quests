import { AppState, DailyCapsule, NotificationSchedule, Quest, ScheduledNotice } from "../types/quests";
import { addDays, cycleDay, formatDuration, nextResetAt, parseDay } from "./dates";
import { DayProgress, isDone, poolFor, progressFor } from "./progress";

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

function capsuleFor(state: AppState, p: DayProgress, msLeft: number, nextChestPercent: number | null): DailyCapsule {
  const cleared = !p.restDay && p.percent >= 100;
  const chipText = p.restDay ? "DAY OFF" : cleared ? "CLEARED" : `${p.remaining} left · ${shortLeft(msLeft)}`;
  const title = p.restDay ? "Day off · no missions scheduled" : cleared ? "Day cleared · 100%" : `Today · ${p.percent}%`;
  const parts: string[] = [];
  if (!p.restDay && !cleared) {
    parts.push(`${p.remaining} mission${p.remaining === 1 ? "" : "s"} left`);
    if (nextChestPercent !== null) parts.push(`next crate at ${nextChestPercent}%`);
  }
  parts.push(`resets in ${formatDuration(msLeft)}`);
  const body = parts.join(" · ");
  return {
    percent: p.percent,
    remaining: p.remaining,
    total: p.total,
    chipText,
    title,
    body: body.charAt(0).toUpperCase() + body.slice(1),
    streakDays: state.profile.streakDays,
    nextChestPercent,
  };
}

function reminderFor(q: Quest, day: string, resetHour: number): ScheduledNotice | null {
  if (!q.reminderTime) return null;
  const at = instantInCycle(day, q.reminderTime, resetHour);
  if (at === null) return null;
  return {
    id: `${q.id}@${day}`,
    atMillis: at,
    title: q.title,
    body: q.kind === "side" ? "Job due today · tap to open your board" : `Mission ready · +${q.shardReward} Gems on completion`,
  };
}

export function buildSchedule(state: AppState, now: Date): NotificationSchedule {
  const { dailyResetHour: resetHour, dailyCapsuleEnabled, remindersEnabled, eodWarningEnabled, eodWarningHours } = state.settings;
  const today = cycleDay(now, resetHour);
  const tomorrow = addDays(today, 1);
  const reset = nextResetAt(now, resetHour).getTime();
  const msLeft = reset - now.getTime();
  const nowMs = now.getTime();

  const p = progressFor(state, today, state.dailyReservePercent);
  const nextChest = state.dailyChests.find((c) => !c.claimed && c.threshold > p.percent)?.threshold ?? null;

  const tomorrowPool = poolFor(state, tomorrow);
  const tomorrowProgress: DayProgress = {
    earned: 0,
    total: tomorrowPool.reduce((s, q) => s + Math.max(1, q.activityPoints), 0),
    percent: 0,
    remaining: tomorrowPool.length,
    restDay: tomorrowPool.length === 0,
  };

  let nextDayCapsule: DailyCapsule | null = null;
  if (dailyCapsuleEnabled) {
    const c = capsuleFor(state, tomorrowProgress, 24 * HOUR, 20);
    nextDayCapsule = {
      ...c,
      chipText: tomorrowProgress.restDay ? "DAY OFF" : `${tomorrowProgress.remaining} left`,
      title: tomorrowProgress.restDay ? "Day off · no missions scheduled" : "New day · 0%",
      body: tomorrowProgress.restDay
        ? "Enjoy the break. Your streak is safe."
        : `${tomorrowProgress.remaining} mission${tomorrowProgress.remaining === 1 ? "" : "s"} on today's contract`,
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
      if (q.kind === "daily" || !isDone(q)) {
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
        body: `${p.remaining} mission${p.remaining === 1 ? "" : "s"} left to clear today${state.profile.streakDays > 0 ? ` · ${state.profile.streakDays}-day streak on the line` : ""}`,
      };
    }
    if (!tomorrowProgress.restDay) {
      reminders.push({
        id: `eod@${tomorrow}`,
        atMillis: reset + 24 * HOUR - warnMs,
        title: `Day ends in ${eodWarningHours}h`,
        body: `${tomorrowProgress.remaining} mission${tomorrowProgress.remaining === 1 ? "" : "s"} left to clear today`,
      });
    }
  }

  reminders.sort((a, b) => a.atMillis - b.atMillis);

  return {
    capsule: dailyCapsuleEnabled ? capsuleFor(state, p, msLeft, nextChest) : null,
    reminders,
    eodWarning,
    resetAtMillis: reset,
    nextDayCapsule,
  };
}
