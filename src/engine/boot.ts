import { AppState } from "../types/quests";
import { migrate } from "./migrate";
import { applyRollover } from "./rollover";

/** Turns raw saved JSON into a ready-to-play state, or null when there is no save yet. */
export function bootState(raw: string | null, now: Date): AppState | null {
  if (raw === null || raw.trim() === "") return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Your save file could not be read");
  }
  const state = migrate(parsed, now);
  applyRollover(state, now);
  return state;
}
