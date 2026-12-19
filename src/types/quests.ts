import type { IslandColors, PaletteId, SystemColors } from "../engine/palettes";
export type ThemeChoice = "system" | "light" | "dark";
export type RepeatUnit = "day" | "week" | "month" | "year";
export type ListColor =
  | "red" | "orange" | "yellow" | "green" | "mint" | "teal" | "blue" | "indigo" | "purple" | "pink" | "brown" | "gray";
export type ListIcon =
  | "list" | "home" | "repeat" | "book" | "briefcase" | "user" | "cart" | "dumbbell" | "heart" | "sparkles"
  | "leaf" | "car" | "paw" | "music" | "plane" | "wallet";

/**
 * Every `every` units, starting on the task's date (the anchor).
 * weekdays (0 = Monday .. 6 = Sunday) only apply to "week"; empty means the anchor's weekday.
 */
export interface Repeat {
  every: number;
  unit: RepeatUnit;
  weekdays: number[];
}

export interface ChecklistItem {
  id: string;
  title: string;
  done: boolean;
  /** Routine steps: how long the step takes; ticking the step before it starts its timer. */
  minutes?: number;
}

/** A note: its own item, linked from any number of tasks. Lines "- [ ] x" / "- [x] x" are a checklist. */
export interface Note {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

/** An undated task that grows louder the longer it sits. */
export interface Haunt {
  /** Cycle day haunting started. */
  since: string;
  /** HH:MM daily nudge once it is 7+ days old, or null. */
  nudge: string | null;
}

/** One finished task, kept for History. */
export interface LogEntry {
  day: string;
  taskId: string;
  title: string;
  listId: string | null;
  at: string;
}

export interface Task {
  id: string;
  title: string;
  noteIds: string[];
  haunt: Haunt | null;
  listId: string | null;
  /** One-off: due day. Repeating: first occurrence (anchor). YYYY-MM-DD or null (someday). */
  date: string | null;
  /** HH:MM. Also the reminder time. */
  time: string | null;
  repeat: Repeat | null;
  subtasks: ChecklistItem[];
  /** Cycle day the completion counts toward. For a repeating task it is the occurrence that was done. */
  completedDay: string | null;
  completedAt: string | null;
  createdAt: string;
  /** Set on the day planner's routine tasks. */
  routine?: "morning" | "evening";
  /** Focus sessions for this task: how long, and which phone mode to turn on meanwhile. */
  focus?: TaskFocus | null;
}

/** A phone mode a focus session turns on: Do Not Disturb, or one of Quests' own modes in Settings → Modes. */
export type FocusMode = "none" | "dnd" | "study" | "work" | "workout" | "drive";

export interface TaskFocus {
  minutes: number;
  mode: FocusMode;
}

export interface TaskList {
  id: string;
  name: string;
  color: ListColor;
  icon: ListIcon;
  createdAt: string;
}

export interface Profile {
  name: string;
}

export interface PlannerAlarm {
  enabled: boolean;
  /** Alarm sound URI; null = the phone's default alarm sound. */
  sound: string | null;
  soundTitle: string | null;
  vibrate: boolean;
  snoozeMinutes: number;
  gradual: boolean;
}

/** Day planner: wake and bed times, alarm, quiet nights, routines. */
export interface PlannerSettings {
  enabled: boolean;
  wake: string;
  bed: string;
  weekendWake: string;
  weekendBed: string;
  windDownMinutes: number;
  alarm: PlannerAlarm;
  /** Reminders during sleep wait for morning. The alarm always rings. */
  quietAtNight: boolean;
  sleepIsland: "moon" | "hidden";
  morningRoutine: boolean;
  eveningRoutine: boolean;
}

export type DisruptionKind = "slept-in" | "late-night" | "out" | "off";

/** Disrupt today: one per day, gone after the next day. */
export interface Disruption {
  day: string;
  kind: DisruptionKind;
  /** slept-in: the new wake time; out: reminders quiet until. */
  at: string | null;
  /** late-night: hours later to bed. */
  lateBy: number;
  /** late-night: move tomorrow's alarm by lateBy too. */
  moveAlarm: boolean;
  /** slept-in: times cleared from today's tasks, restored on undo. */
  untimed: { id: string; time: string }[];
}

export interface AppSettings {
  dailyResetHour: number;
  weekStart: number;
  theme: ThemeChoice;
  /** Colour palette; "system" uses the wallpaper colours (Android 12+). */
  palette: PaletteId;
  /** Last wallpaper colours the phone reported, so the island can use them with the app closed. */
  systemColors: SystemColors | null;
  dailyCapsuleEnabled: boolean;
  /** Floating bubble on the screen edge (Android, needs "Display over other apps"). Off: the Live Update only. */
  islandEnabled: boolean;
  /** Reminders open the island as an alert instead of a notification, when it can show. */
  islandAlerts: boolean;
  /** Hide the island while a full-screen app (video, game) is showing. */
  islandHideFullscreen: boolean;
  /** Hide the island once everything due today is done. */
  islandHideWhenDone: boolean;
  /** Morning brief: what today holds, at briefTime (HH:MM). */
  briefEnabled: boolean;
  briefTime: string;
  /** Plan tomorrow: an end-of-day notice (what's left, what's on tomorrow) that opens the plan sheet, at checkTime (HH:MM). */
  checkEnabled: boolean;
  checkTime: string;
  remindersEnabled: boolean;
  eodWarningEnabled: boolean;
  eodWarningHours: number;
  soundsEnabled: boolean;
  hapticsEnabled: boolean;
  onboarded: boolean;
  planner: PlannerSettings;
  /** Existing users: the one-time "New: Day planner" card on Today. */
  plannerCard: "show" | "done";
  /** How long finished tasks are kept in History: days, or null for forever. */
  keepFinishedDays: KeepFinished;
  live: LiveSettings;
}

/** The Live Update (Android status bar, lock screen). */
export interface LiveSettings {
  /** "matters": the status-bar chip only for countdowns, late tasks, routines, wind-down, focus and meetings; otherwise a quiet notification. */
  promote: "always" | "matters";
  /** On the lock screen: everything, just the count, or nothing. */
  lockScreen: "full" | "count" | "hidden";
  /** Android 17+: big numbers instead of the timeline bar. */
  style: "timeline" | "numbers";
  /** Today's calendar events on the timeline (read on the phone, never saved). */
  calendar: boolean;
  /** Length of a focus session. */
  focusMinutes: number;
}

/** A running (endsAt) or paused (pausedLeft) focus session on a task or a routine step. */
export interface Focus {
  taskId: string;
  stepId: string | null;
  title: string;
  minutes: number;
  /** Phone mode on while it runs. */
  mode?: FocusMode;
  endsAt: number | null;
  pausedLeft: number | null;
}

export type KeepFinished = 0 | 30 | 90 | 365 | null;

export interface AppState {
  schemaVersion: 6;
  profile: Profile;
  settings: AppSettings;
  lastDailyCycle: string;
  tasks: Task[];
  lists: TaskList[];
  notes: Note[];
  /** Completions not yet moved to the app's history file. */
  log: LogEntry[];
  disruptions: Disruption[];
  focus: Focus | null;
  /** The day (cycle day) tomorrow was planned on: Plan tomorrow stays quiet for the rest of it. */
  plannedOn?: string | null;
}

export interface UpsertTaskPayload {
  id: string | null;
  title: string;
  /** Undefined keeps the task's links. */
  noteIds?: string[];
  /** Undefined keeps; null turns haunting off; an object turns it on. */
  haunt?: { nudge: string | null } | null;
  /** Creates a note and links it (share, brain dump, the editor's "New note"). */
  newNote?: { title: string; body: string };
  listId: string | null;
  date: string | null;
  time: string | null;
  repeat: Repeat | null;
  subtasks: string[];
  /** Minutes per step, parallel to [subtasks]; null clears, undefined (or no array) keeps. */
  stepMinutes?: (number | null)[];
  /** Undefined keeps; null turns focus off for the task. */
  focus?: TaskFocus | null;
}

export interface UpsertListPayload {
  id: string | null;
  name: string;
  color: ListColor;
  icon: ListIcon;
}

export interface CapsuleStatus {
  supported: boolean;
  sdkInt: number;
  /** "Manufacturer Model", for the problem report; empty off Android. */
  deviceModel?: string;
  notificationsEnabled: boolean;
  promotedNotificationsEnabled: boolean;
  exactAlarmsAllowed: boolean;
  /** "Display over other apps" granted, so the floating island can show. */
  overlayAllowed?: boolean;
  /** Android isn't limiting Quests in the background, so it won't stop the island. */
  batteryUnrestricted?: boolean;
  /** Installed AI apps (package names) the brain dump can go to. */
  aiApps?: string[];
  /** Wallpaper colours (Android 12+). */
  systemColors?: SystemColors;
  /** Android 14+: the full-screen alarm screen is allowed. */
  fullScreenAllowed?: boolean;
  /** Calendar can be read for the Live Update's timeline. */
  calendarAllowed?: boolean;
  /** Do Not Disturb access, for a task's focus mode. */
  dndAllowed?: boolean;
  platform: string;
}

/** Something the user did from a notification while the app was closed. */
export interface QueuedAction {
  /** share: title holds the whole shared text (an AI reply with tasks, or a link). */
  type: "done" | "add" | "share";
  taskId: string;
  day: string;
  title: string;
  atMillis: number;
}

export type TabId = "today" | "upcoming" | "lists" | "notes";

export interface AgendaItem {
  id: string;
  title: string;
  /** #RRGGBB of the task's list. */
  color: string;
  listName: string;
  time: string | null;
  done: boolean;
}

export interface AgendaDay {
  day: string;
  startMillis: number;
  endMillis: number;
  items: AgendaItem[];
}

export interface ScheduledNotice {
  id: string;
  kind: "reminder" | "eod" | "brief" | "check" | "winddown";
  /** For reminders: the task; for eod: empty. */
  taskId: string;
  day: string;
  atMillis: number;
  title: string;
  body: string;
}


export interface IslandSettings {
  alerts: boolean;
  hideFullscreen: boolean;
  hideWhenDone: boolean;
  colors: IslandColors;
  /** How the island looks while asleep (day planner). */
  sleepIsland: "moon" | "hidden";
  /** The day planner is on (the island offers Disrupt today). */
  planner: boolean;
}

export interface NotificationSchedule {
  capsuleEnabled: boolean;
  islandEnabled: boolean;
  island: IslandSettings;
  agenda: AgendaDay[];
  notices: ScheduledNotice[];
  /** Wake alarms, soonest first (day planner). */
  alarms: WakeAlarm[];
  planner: { enabled: boolean; alarm: PlannerAlarm; sleepIsland: "moon" | "hidden" };
}

export interface WakeAlarm {
  id: string;
  day: string;
  atMillis: number;
  /** HH:MM */
  label: string;
}

/** Where the day is, for the island: a routine, winding down, asleep, or the ordinary day. */
export interface DayPhase {
  kind: "day" | "routine" | "winddown" | "sleep";
  label: string;
  /** When this phase ends (re-render then), or null. */
  untilMs: number | null;
  routineId: string | null;
  stepId: string | null;
  stepTitle: string | null;
  done: number;
  total: number;
}

/** What a dial draws for a window of time (absolute ms). */
export interface DialSegment {
  kind: "sleep" | "winddown" | "morning" | "evening";
  from: number;
  to: number;
  done?: number;
  total?: number;
}

export interface DialMark {
  id: string;
  title: string;
  at: number;
  color: string;
  done: boolean;
  /** The next open task from now. */
  next: boolean;
  /** 0 on the ring; 1, 2… outward when tasks are close together. */
  lane: number;
}

export interface DialModel {
  from: number;
  to: number;
  now: number;
  segments: DialSegment[];
  marks: DialMark[];
  /** Open tasks today with no time (routines excluded). */
  untimed: number;
  /** Today's wake and bed (HH:MM) when the planner is on. */
  wake: string | null;
  bed: string | null;
}

/** Choices made in first-run setup, before anything is saved. */
export interface SetupDraft {
  mode: "simple" | "custom";
  name: string;
  starters: ("chores" | "routine" | "study" | "work" | "personal")[];
  examples: boolean;
  routineSteps: { morning: string[]; evening: string[] };
  /** New day starts at (Custom); null = 2 h before wake, 03:00–05:00. */
  resetHour: number | null;
  settings: AppSettings;
}
