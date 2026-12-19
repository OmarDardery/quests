/** History: finished tasks, kept for as long as the user chose. Long-term history lives outside the state. */
import { AppState, KeepFinished, LogEntry } from "../types/quests";
import { addDays, daysBetween } from "./dates";

/** Days a finished one-off stays in the state (Lists' Done, undo) before only History has it. */
export const FINISHED_IN_STATE_DAYS = 7;
/** Log entries the app hasn't collected yet stay at most this long in the state. */
export const LOG_CAP_DAYS = 60;

const byTime = (a: LogEntry, b: LogEntry) => a.day.localeCompare(b.day) || a.at.localeCompare(b.at);

/** Moves log entries from before `today` into history. Null when there is nothing to move. */
export function drainLog(state: AppState, history: LogEntry[], today: string): { state: AppState; history: LogEntry[] } | null {
  const old = state.log.filter((e) => e.day < today);
  if (!old.length) return null;
  const key = (e: LogEntry) => `${e.taskId}|${e.day}|${e.at}`;
  const have = new Set(history.map(key));
  return {
    state: { ...state, log: state.log.filter((e) => e.day >= today) },
    history: [...history, ...old.filter((e) => !have.has(key(e)))].sort(byTime),
  };
}

export function pruneHistory(history: LogEntry[], keep: KeepFinished, today: string): LogEntry[] {
  if (keep === null) return history;
  return history.filter((e) => daysBetween(e.day, today) <= keep && keep > 0);
}

/** Days with finished tasks in (fromDay − span, fromDay], newest first; entries newest first. */
export function historyDays(history: LogEntry[], log: LogEntry[], fromDay: string, span: number): { day: string; entries: LogEntry[] }[] {
  const after = addDays(fromDay, -span);
  const byDay = new Map<string, LogEntry[]>();
  for (const e of [...history, ...log]) {
    if (e.day > fromDay || e.day <= after) continue;
    const list = byDay.get(e.day) ?? [];
    list.push(e);
    byDay.set(e.day, list);
  }
  return [...byDay.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([day, entries]) => ({ day, entries: entries.sort((a, b) => b.at.localeCompare(a.at)) }));
}

const isEntry = (e: unknown): e is LogEntry =>
  !!e && typeof e === "object" && typeof (e as LogEntry).day === "string" && typeof (e as LogEntry).title === "string";

/** A backup file: the state with history under `archive`. */
export function exportBackup(state: AppState, history: LogEntry[]): string {
  return JSON.stringify({ ...state, archive: history }, null, 2);
}

/** Splits a backup into state and history. Backups from 1.x have no archive. */
export function splitBackup(raw: string): { state: unknown; history: LogEntry[] } {
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { state: parsed, history: [] };
  const { archive, ...state } = parsed;
  return { state, history: Array.isArray(archive) ? archive.filter(isEntry) : [] };
}

/** Rollover part: drops finished one-offs past their week and log entries past the cap. Mutates `state`. */
export function tidyFinished(state: AppState, today: string): void {
  const keep = state.settings.keepFinishedDays;
  const window = Math.min(FINISHED_IN_STATE_DAYS, keep ?? FINISHED_IN_STATE_DAYS);
  state.tasks = state.tasks.filter((t) => t.repeat !== null || !t.completedDay || daysBetween(t.completedDay, today) <= window);
  state.log = state.log.filter((e) => daysBetween(e.day, today) <= LOG_CAP_DAYS);
}
