import { invoke } from "@tauri-apps/api/core";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

const KEY = "quests_v3";
const LEGACY_KEY = "quests_planner_v2";

export async function loadRaw(): Promise<string | null> {
  if (isTauriRuntime()) return (await invoke<string | null>("load_state_raw")) ?? null;
  return localStorage.getItem(KEY) ?? localStorage.getItem(LEGACY_KEY);
}

export async function saveRaw(json: string): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("save_state_raw", { json });
    return;
  }
  localStorage.setItem(KEY, json);
}

const HISTORY_KEY = "quests_history";

/** History of finished tasks (a JSON array), kept apart from the state. */
export async function loadHistoryRaw(): Promise<string | null> {
  if (isTauriRuntime()) return (await invoke<string | null>("load_history_raw")) ?? null;
  return localStorage.getItem(HISTORY_KEY);
}

export async function saveHistoryRaw(json: string): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("save_history_raw", { json });
    return;
  }
  localStorage.setItem(HISTORY_KEY, json);
}
