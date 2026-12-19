/**
 * Focus sessions: a timer on one task or routine step, shown in the Live Update and on Today.
 * Pure functions on a copy of the state; times are ms.
 */
import type { AppState } from "../types/quests";

const MIN = 60_000;
const clone = (s: AppState): AppState => structuredClone(s);

export function startFocus(state: AppState, nowMs: number, taskId: string, stepId: string | null = null, minutes?: number): AppState {
  const s = clone(state);
  const t = s.tasks.find((x) => x.id === taskId);
  if (!t) throw new Error("Task not found");
  const step = stepId ? t.subtasks.find((x) => x.id === stepId) : undefined;
  const m = Math.max(1, Math.round(minutes ?? step?.minutes ?? t.focus?.minutes ?? s.settings.live?.focusMinutes ?? 25));
  const mode = t.focus?.mode ?? "none";
  s.focus = { taskId: t.id, stepId: step?.id ?? null, title: step?.title ?? t.title, minutes: m, mode, endsAt: nowMs + m * MIN, pausedLeft: null };
  return s;
}

export function pauseFocus(state: AppState, nowMs: number): AppState {
  const s = clone(state);
  const f = s.focus;
  if (f?.endsAt) s.focus = { ...f, endsAt: null, pausedLeft: Math.max(0, f.endsAt - nowMs) };
  return s;
}

export function resumeFocus(state: AppState, nowMs: number): AppState {
  const s = clone(state);
  const f = s.focus;
  if (f && f.endsAt === null) s.focus = { ...f, endsAt: nowMs + (f.pausedLeft ?? 0), pausedLeft: null };
  return s;
}

/** More time; after it ran out, [minutes] from now. */
export function addFocus(state: AppState, nowMs: number, minutes: number): AppState {
  const s = clone(state);
  const f = s.focus;
  if (!f) return s;
  const add = minutes * MIN;
  s.focus = f.endsAt === null
    ? { ...f, minutes: f.minutes + minutes, pausedLeft: (f.pausedLeft ?? 0) + add }
    : f.endsAt <= nowMs
      ? { ...f, minutes, endsAt: nowMs + add }
      : { ...f, minutes: f.minutes + minutes, endsAt: f.endsAt + add };
  return s;
}

export function stopFocus(state: AppState): AppState {
  const s = clone(state);
  s.focus = null;
  return s;
}

/** The task is gone or done: its focus ends (mutates s). */
export function endFocusFor(s: AppState, taskId: string): void {
  if (s.focus?.taskId === taskId) s.focus = null;
}

/** A step was ticked: if it was the focused one, move to the next timed step or end (mutates s). */
export function followStep(s: AppState, nowMs: number, taskId: string, itemId: string): void {
  const f = s.focus;
  if (!f || f.taskId !== taskId || f.stepId !== itemId) return;
  const t = s.tasks.find((x) => x.id === taskId);
  const at = t?.subtasks.findIndex((x) => x.id === itemId) ?? -1;
  if (!t || at < 0 || !t.subtasks[at].done) return;
  const next = t.subtasks.slice(at + 1).find((x) => !x.done);
  s.focus = next?.minutes
    ? { taskId: t.id, stepId: next.id, title: next.title, minutes: next.minutes, mode: f.mode ?? "none", endsAt: nowMs + next.minutes * MIN, pausedLeft: null }
    : null;
}
