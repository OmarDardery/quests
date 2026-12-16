import { invoke } from "@tauri-apps/api/core";
import { listen, UnlistenFn } from "@tauri-apps/api/event";
import { CapsuleActionEvent, CapsuleStatus, NotificationSchedule } from "../types/quests";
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

  startFocusCapsule: (args: {
    questId: string;
    title: string;
    subtitle: string;
    totalSeconds: number;
    remainingSeconds: number;
    completedSteps: number;
    totalSteps: number;
  }) => native<void>("start_focus_capsule", { args }),
  pauseFocusCapsule: () => native<void>("pause_focus_capsule"),
  resumeFocusCapsule: () => native<void>("resume_focus_capsule"),
  stopFocusCapsule: () => native<void>("stop_focus_capsule"),

  syncSchedule: (args: NotificationSchedule) => native<void>("sync_schedule", { args }),

  onCapsuleAction: async (handler: (event: CapsuleActionEvent) => void): Promise<UnlistenFn> => {
    if (!isTauriRuntime()) return () => {};
    return listen<CapsuleActionEvent>("capsule-action", (event) => handler(event.payload));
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
