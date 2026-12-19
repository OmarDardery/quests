import { AppState, CapsuleStatus } from "../types/quests";

export type PermissionId = "notifications" | "liveUpdates" | "exactAlarms" | "fullScreen" | "dnd" | "calendar" | "overlay" | "battery";

export interface MissingPermission {
  id: PermissionId;
  label: string;
  /** What it's for and where to turn it on. */
  sub: string;
}

/**
 * Permissions Quests is missing for what's switched on, most important first.
 * Empty off Android, or when everything needed is granted (Settings then hides the group).
 */
export function missingPermissions(s: AppState, cap: CapsuleStatus | null): MissingPermission[] {
  if (!cap?.supported) return [];
  const set = s.settings;
  const sdk = cap.sdkInt ?? 0;
  const out: MissingPermission[] = [];
  const add = (on: boolean, id: PermissionId, label: string, sub: string) => on && out.push({ id, label, sub });
  add(!cap.notificationsEnabled, "notifications", "Notifications", "For the Live Update and reminders");
  add(set.dailyCapsuleEnabled && cap.promotedNotificationsEnabled === false, "liveUpdates", "Live Updates", "To show in the status bar. Turn on Live updates");
  add(sdk >= 31 && !cap.exactAlarmsAllowed, "exactAlarms", "Alarms & reminders", "So reminders and the wake alarm are on time");
  add(set.planner.enabled && set.planner.alarm.enabled && cap.fullScreenAllowed === false, "fullScreen", "Full-screen alarm", "So the wake alarm shows over the lock screen");
  add(s.tasks.some((t) => !t.completedAt && t.focus && t.focus.mode !== "none") && cap.dndAllowed === false, "dnd", "Do Not Disturb", "So focus can turn on a phone mode");
  add(set.live.calendar && cap.calendarAllowed === false, "calendar", "Calendar", "For events on the Live Update's timeline");
  add(set.islandEnabled && cap.overlayAllowed === false, "overlay", "Display over other apps", "For the floating bubble");
  add(cap.batteryUnrestricted === false, "battery", "Battery: Unrestricted", "So Android doesn't stop Quests in the background");
  return out;
}
