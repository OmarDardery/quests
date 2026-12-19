import { addPluginListener, invoke } from "@tauri-apps/api/core";
import { AppState, CapsuleStatus, NotificationSchedule } from "../types/quests";
import type { Drained } from "../engine/islandSync";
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
  requestCalendar: () => native<CapsuleStatus>("request_calendar", undefined, WEB_STATUS),
  openExactAlarmSettings: () => native<void>("open_exact_alarm_settings"),
  openOverlaySettings: () => native<void>("open_overlay_settings"),
  openDndSettings: () => native<void>("open_dnd_settings"),
  openFullScreenSettings: () => native<void>("open_full_screen_settings"),
  /** The system alarm-sound picker. Null when cancelled; uri null = default sound. */
  pickAlarmSound: async (current: string | null): Promise<{ uri: string | null; title: string } | null> => {
    const r = await native<{ picked: boolean; uri: string | null; title: string }>("pick_alarm_sound", { args: { current } }, { picked: false, uri: null, title: "" });
    return r.picked ? { uri: r.uri, title: r.title } : null;
  },
  /** Asks Android to stop limiting Quests in the background, so the island isn't stopped. */
  requestBatteryExemption: () => native<void>("request_battery_exemption"),
  /** Android share sheet with the backup as a file ("Save to Drive", Files, email…). */
  shareBackup: (json: string, fileName: string) => native<void>("share_backup", { args: { json, fileName } }),
  /** Shares a binary file (base64) through the share sheet. */
  shareFile: (base64: string, fileName: string, mime: string, title: string) =>
    native<void>("share_backup", { args: { json: "", fileName, base64, mime, title } }),
  /** Opens [pkg] (or the share sheet) with [text] typed in. */
  sendText: (text: string, pkg: string | null) => native<void>("send_text", { args: { text, pkg } }),
  /** Opens a web link in the browser, or a mailto: link in the email app. */
  openUrl: (url: string) =>
    isTauriRuntime() ? invoke<void>("plugin:capsule|open_url", { args: { url } }) : Promise.resolve(void window.open(url, "_blank", "noopener")),
  /** Android file picker; resolves to the file's text, or null if cancelled. */
  pickBackup: async (): Promise<string | null> => (await native<{ text: string | null }>("pick_backup", undefined, { text: null })).text ?? null,
  /** Schedule for the capsule and alarms, plus the state the island works on. */
  syncSchedule: (args: NotificationSchedule & { state: AppState }) => native<void>("sync_schedule", { args }),
  /** What the user did from notifications and the island since last time; cleared by this call. */
  drainQueue: async (): Promise<Drained> => {
    const r = await native<Drained>("drain_queue", undefined, { actions: [], state: null });
    return { actions: r?.actions ?? [], state: r?.state ?? null, open: r?.open ?? null };
  },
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
