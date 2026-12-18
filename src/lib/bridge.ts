import { addPluginListener, invoke } from "@tauri-apps/api/core";
import { CapsuleStatus, NotificationSchedule, QueuedAction } from "../types/quests";
import { isTauriRuntime } from "./persist";

const WEB_STATUS: CapsuleStatus = {
  supported: false,
  sdkInt: 0,
  notificationsEnabled: false,
  promotedNotificationsEnabled: false,
  exactAlarmsAllowed: false,
  platform: "web-preview",
};

const native = <T,>(cmd: string, args?: Record<string, unknown>, fallback?: T): Promise<T> =>
  isTauriRuntime() ? invoke<T>(`plugin:capsule|${cmd}`, args) : Promise.resolve(fallback as T);

export const capsuleApi = {
  getStatus: () => native<CapsuleStatus>("get_capsule_status", undefined, WEB_STATUS),
  requestPermissions: () => native<CapsuleStatus>("request_capsule_permissions", undefined, WEB_STATUS),
  openLiveUpdateSettings: () => native<void>("open_live_update_settings"),
  openExactAlarmSettings: () => native<void>("open_exact_alarm_settings"),
  openOverlaySettings: () => native<void>("open_overlay_settings"),
  /** Android share sheet with the backup as a file ("Save to Drive", Files, email…). */
  shareBackup: (json: string, fileName: string) => native<void>("share_backup", { args: { json, fileName } }),
  /** Android file picker; resolves to the file's text, or null if cancelled. */
  pickBackup: async (): Promise<string | null> => (await native<{ text: string | null }>("pick_backup", undefined, { text: null })).text ?? null,
  syncSchedule: (args: NotificationSchedule) => native<void>("sync_schedule", { args }),
  /** What the user did from notifications since last time; cleared by this call. */
  drainQueue: async (): Promise<QueuedAction[]> => (await native<{ actions: QueuedAction[] }>("drain_queue", undefined, { actions: [] })).actions ?? [],
  haptic: (kind: string) => native<void>("haptic", { args: { kind } }),
  /** Fires when a notification button was used while the app is running. */
  onQueueChanged: async (handler: () => void): Promise<() => void> => {
    if (!isTauriRuntime()) return () => {};
    try {
      const l = await addPluginListener("capsule", "queue-changed", handler);
      return () => void l.unregister();
    } catch {
      return () => {};
    }
  },
};

export async function openExternal(url: string): Promise<void> {
  if (isTauriRuntime()) {
    const { openUrl } = await import("@tauri-apps/plugin-opener");
    await openUrl(url);
  } else {
    window.open(url, "_blank", "noopener");
  }
}
