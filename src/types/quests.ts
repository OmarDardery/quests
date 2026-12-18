/** routine: repeats on a schedule · todo: one-off, optional due date · weekly: once per week. */
export type TaskKind = "routine" | "todo" | "weekly";
export type Slot = "morning" | "afternoon" | "evening" | "anytime";
/** 1 = light, 2 = normal, 3 = heavy. Weighs a task in today's progress (10 / 20 / 40). */
export type Weight = 1 | 2 | 3;
export type ThemeChoice = "system" | "light" | "dark";
/** days: 0 = Monday .. 6 = Sunday. anchor: YYYY-MM-DD. */
export type RepeatRule =
  | { type: "daily" }
  | { type: "weekdays"; days: number[] }
  | { type: "interval"; every: number; anchor: string }
  | { type: "monthly"; day: number };

export interface ChecklistItem {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  notes: string;
  kind: TaskKind;
  projectId: string | null;
  weight: Weight;
  targetCount: number;
  currentCount: number;
  checklist: ChecklistItem[];
  focusMinutes: number;
  dueDate: string | null;
  repeat: RepeatRule | null;
  slot: Slot;
  reminderTime: string | null;
  /** Cycle day (YYYY-MM-DD) the completion counts toward. */
  completedDay: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface Project {
  id: string;
  title: string;
  notes: string;
  archived: boolean;
  createdAt: string;
}

export interface DailyHistoryEntry {
  cycleDate: string;
  percent: number;
  tasksDone: number;
  focusMinutes: number;
}

export interface Profile {
  name: string;
  streakDays: number;
  bestStreak: number;
  streakShields: number;
  totalDone: number;
  totalFocusMinutes: number;
}

export interface AppSettings {
  dailyResetHour: number;
  weeklyResetWeekday: number;
  theme: ThemeChoice;
  dailyCapsuleEnabled: boolean;
  focusCapsuleEnabled: boolean;
  remindersEnabled: boolean;
  eodWarningEnabled: boolean;
  eodWarningHours: number;
  soundsEnabled: boolean;
  hapticsEnabled: boolean;
  onboarded: boolean;
}

export interface AppState {
  schemaVersion: 4;
  profile: Profile;
  settings: AppSettings;
  lastDailyCycle: string;
  lastWeeklyCycle: string;
  tasks: Task[];
  projects: Project[];
  history: DailyHistoryEntry[];
}

export interface UpsertTaskPayload {
  id: string | null;
  title: string;
  notes: string;
  kind: TaskKind;
  projectId: string | null;
  weight: Weight;
  targetCount: number;
  checklist: string[];
  focusMinutes: number;
  dueDate: string | null;
  repeat: RepeatRule | null;
  slot: Slot;
  reminderTime: string | null;
}

export interface UpsertProjectPayload {
  id: string | null;
  title: string;
  notes: string;
}

export interface CapsuleStatus {
  supported: boolean;
  sdkInt: number;
  notificationsEnabled: boolean;
  promotedNotificationsEnabled: boolean;
  exactAlarmsAllowed: boolean;
  platform: string;
}

export interface CapsuleActionEvent {
  action: "tick" | "pause" | "resume" | "complete" | "stop";
  questId: string;
  remainingSeconds: number;
}

export type TabId = "today" | "upcoming" | "projects" | "settings";

export interface FocusSession {
  questId: string | null;
  title: string;
  subtitle: string;
  totalSeconds: number;
  remainingSeconds: number;
  isPaused: boolean;
  completedSteps: number;
  totalSteps: number;
}

export interface DailyCapsule {
  percent: number;
  remaining: number;
  total: number;
  chipText: string;
  title: string;
  body: string;
  streakDays: number;
}

export interface ScheduledNotice {
  id: string;
  atMillis: number;
  title: string;
  body: string;
}

export interface NotificationSchedule {
  capsule: DailyCapsule | null;
  reminders: ScheduledNotice[];
  eodWarning: ScheduledNotice | null;
  resetAtMillis: number;
  nextDayCapsule: DailyCapsule | null;
}
