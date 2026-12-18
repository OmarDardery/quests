import { AgendaDay, AppState, IslandSettings, NotificationSchedule, ScheduledNotice, Task, WakeAlarm } from "../types/quests";
import { addDays, cycleDay, parseDay } from "./dates";
import { byTime, disruptionOn, isDoneOn, poolFor } from "./progress";
import { clockOf, planFor, sleepWindowAt } from "./planner";
import { LIST_COLORS, NO_LIST_COLOR } from "./seed";
import { islandColors } from "./palettes";

const HOUR = 3_600_000;
export const AGENDA_DAYS = 7;
const REMINDER_DAYS = 3;

/** Wall-clock instant of HH:MM within a cycle day (times before the reset hour fall on the next calendar day). */
export function instantInCycle(day: string, hhmm: string, resetHour: number): number | null {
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

function cycleStart(day: string, resetHour: number): number {
  const d = parseDay(day);
  d.setHours(resetHour, 0, 0, 0);
  return d.getTime();
}

const plural = (n: number) => `${n} task${n === 1 ? "" : "s"}`;

export function islandSettings(state: AppState): IslandSettings {
  const s = state.settings;
  return { alerts: s.islandAlerts, hideFullscreen: s.islandHideFullscreen, hideWhenDone: s.islandHideWhenDone, style: s.islandStyle, colors: islandColors(s.palette, s.systemColors), sleepIsland: s.planner.sleepIsland, planner: s.planner.enabled };
}

export function buildSchedule(state: AppState, now: Date): NotificationSchedule {
  const { dailyResetHour: resetHour, dailyCapsuleEnabled, remindersEnabled, eodWarningEnabled, eodWarningHours } = state.settings;
  const today = cycleDay(now, resetHour);
  const nowMs = now.getTime();
  const lists = new Map(state.lists.map((l) => [l.id, l]));
  const notices: ScheduledNotice[] = [];

  const agenda: AgendaDay[] = [];
  for (let i = 0; i < AGENDA_DAYS; i++) {
    const day = addDays(today, i);
    const pool = poolFor(state, day).sort(byTime);
    const start = cycleStart(day, resetHour);
    const end = cycleStart(addDays(day, 1), resetHour);
    const item = (t: Task) => {
      const l = t.listId ? lists.get(t.listId) : undefined;
      return {
        id: t.id,
        title: t.title,
        color: l ? LIST_COLORS[l.color] : NO_LIST_COLOR,
        listName: l?.name ?? "",
        time: t.time,
        done: isDoneOn(t, day),
      };
    };
    agenda.push({ day, startMillis: start, endMillis: end, items: pool.map(item) });

    if (remindersEnabled && i < REMINDER_DAYS) {
      for (const t of pool) {
        if (!t.time || isDoneOn(t, day)) continue;
        const at = instantInCycle(day, t.time, resetHour);
        if (at === null || at <= nowMs) continue;
        const l = t.listId ? lists.get(t.listId) : undefined;
        notices.push({
          id: `${t.id}@${day}`, kind: "reminder", taskId: t.id, day, atMillis: at,
          title: t.title, body: l ? `${l.name} · ${t.time}` : `Due at ${t.time}`,
        });
      }
    }
    if (eodWarningEnabled && pool.length > 0) {
      const at = end - eodWarningHours * HOUR;
      const open = pool.filter((t) => !isDoneOn(t, day)).length;
      if (at > nowMs && open > 0) {
        notices.push({
          id: `eod@${day}`, kind: "eod", taskId: "", day, atMillis: at,
          title: `Day ends in ${eodWarningHours}h`,
          body: `${plural(open)} left${state.profile.streakDays > 0 ? ` · ${state.profile.streakDays}-day streak` : ""}`,
        });
      }
    }
    // Morning brief and evening check. Their text is written on the phone when they fire, from the day as it is then.
    const daily = [
      { on: state.settings.briefEnabled, time: state.settings.briefTime, kind: "brief" as const, title: "Good morning" },
      { on: state.settings.checkEnabled, time: state.settings.checkTime, kind: "check" as const, title: "Evening check" },
    ];
    for (const d of daily) {
      if (!d.on) continue;
      const at = instantInCycle(day, d.time, resetHour);
      if (at === null || at <= nowMs) continue;
      notices.push({ id: `${d.kind}@${day}`, kind: d.kind, taskId: "", day, atMillis: at, title: d.title, body: `${plural(pool.length)} today` });
    }
  }
  const planner = state.settings.planner;
  const alarms: WakeAlarm[] = [];
  let quiet = notices;
  if (planner.enabled) {
    for (let i = 0; i <= AGENDA_DAYS; i++) {
      const day = addDays(today, i);
      const plan = planFor(state, day);
      if (planner.alarm.enabled && plan.wakeAt > nowMs) alarms.push({ id: `wake@${day}`, day, atMillis: plan.wakeAt, label: clockOf(plan.wakeAt) });
      if (i < AGENDA_DAYS && plan.windDownAt > nowMs) {
        const evening = poolFor(state, day).some((t) => t.routine === "evening");
        notices.push({
          id: `winddown@${day}`, kind: "winddown", taskId: "", day, atMillis: plan.windDownAt,
          title: "Wind down", body: `Bed at ${clockOf(plan.bedAt)}${evening ? " · evening routine" : ""}`,
        });
      }
    }
    alarms.splice(AGENDA_DAYS);
    // Out all day: reminders before the chosen time wait for it.
    const out = disruptionOn(state, today);
    const until = out?.kind === "out" && out.at ? instantInCycle(today, out.at, resetHour) : null;
    if (until !== null) {
      for (const n of notices) if (n.kind === "reminder" && n.day === today && n.atMillis < until) n.atMillis = until;
    }
    // Quiet at night: reminders and the morning brief wait for wake; the rest is skipped.
    if (planner.quietAtNight) {
      quiet = [];
      for (const n of notices) {
        const w = sleepWindowAt(state, n.atMillis);
        if (!w) quiet.push(n);
        else if (n.kind === "reminder") quiet.push({ ...n, atMillis: w.to, body: `From last night · ${n.body}` });
        else if (n.kind === "brief") quiet.push({ ...n, atMillis: w.to });
      }
    }
  }
  quiet.sort((a, b) => a.atMillis - b.atMillis);
  return {
    capsuleEnabled: dailyCapsuleEnabled, islandEnabled: state.settings.islandEnabled, island: islandSettings(state),
    streakDays: state.profile.streakDays, agenda, notices: quiet, alarms,
    planner: { enabled: planner.enabled, alarm: planner.alarm, sleepIsland: planner.sleepIsland },
  };
}
