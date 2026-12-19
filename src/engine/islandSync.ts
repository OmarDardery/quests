import { AppState, QueuedAction } from "../types/quests";
import { applyQueue } from "./actions";
import { migrate } from "./migrate";
import { applyRollover } from "./rollover";

export interface Drained {
  actions: QueuedAction[];
  /** The island's copy of the state, when it changed it since the app last synced. */
  state?: unknown;
  /** A screen a notification asked the app to open ("plan"). */
  open?: string | null;
}

/**
 * Folds what the native side hands back into the app's state: the island's edited copy (it started
 * from the app's last sync, so it is newer), then any notification actions on top.
 * Returns null when there is nothing to apply.
 */
export function mergeDrained(cur: AppState, now: Date, d: Drained): AppState | null {
  let next: AppState | null = null;
  if (d.state) {
    try {
      next = migrate(d.state, now);
      applyRollover(next, now);
    } catch {
      next = null;
    }
  }
  if (d.actions.length) next = applyQueue(next ?? cur, now, d.actions).state;
  return next;
}
