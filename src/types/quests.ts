export type QuestKind = "daily" | "weekly" | "story" | "side";
export type Realm = "course" | "project" | "career" | "health" | "personal";
export type CosmeticKind = "theme" | "title" | "frame" | "consumable";
export type Slot = "morning" | "afternoon" | "evening" | "anytime";
/** days: 0 = Monday .. 6 = Sunday. anchor: YYYY-MM-DD. */
export type RepeatRule =
  | { type: "daily" }
  | { type: "weekdays"; days: number[] }
  | { type: "interval"; every: number; anchor: string }
  | { type: "monthly"; day: number };

export interface SubObjective {
  id: string;
  title: string;
  completed: boolean;
  bankedEncounter: boolean;
}

export interface Quest {
  id: string;
  title: string;
  description: string;
  kind: QuestKind;
  campaignId: string | null;
  realm: Realm;
  rarity: number;
  activityPoints: number;
  xpReward: number;
  shardReward: number;
  targetCount: number;
  currentCount: number;
  subObjectives: SubObjective[];
  focusMinutes: number;
  dueDate: string | null;
  repeat: RepeatRule | null;
  slot: Slot;
  reminderTime: string | null;
  /** Cycle day (YYYY-MM-DD) the completion counts toward. */
  completedDay: string | null;
  completedAt: string | null;
  claimedAt: string | null;
  createdAt: string;
}

export interface Campaign {
  id: string;
  title: string;
  subtitle: string;
  realm: Realm;
  rarity: number;
  accentColor: string;
  arcBonusShards: number;
  arcBonusClaimed: boolean;
  archived: boolean;
  createdAt: string;
}

export interface MilestoneChest {
  threshold: number;
  tier: string;
  shards: number;
  xp: number;
  tickets: number;
  claimed: boolean;
}

export interface IrlReward {
  id: string;
  title: string;
  description: string;
  icon: string;
  costShards: number;
  redemptionCount: number;
  lastRedeemedAt: string | null;
}

export interface CosmeticItem {
  id: string;
  name: string;
  description: string;
  kind: CosmeticKind;
  rarity: number;
  value: string;
}

export interface WarpResultItem {
  item: CosmeticItem;
  isNew: boolean;
  dustAwarded: number;
  bonusShards: number;
  bonusShields: number;
}

export interface WarpPullResponse {
  results: WarpResultItem[];
  state: AppState;
}

export interface RewardBundle {
  title: string;
  xp: number;
  seasonXp: number;
  shards: number;
  tickets: number;
  dust: number;
  shields: number;
  levelsGained: number;
  seasonLevelsGained: number;
  claimedLabels: string[];
}

export interface ActionResponse {
  state: AppState;
  rewards: RewardBundle | null;
}

export interface DailyHistoryEntry {
  cycleDate: string;
  activityPoints: number;
  questsCompleted: number;
  focusMinutes: number;
}

export interface PlayerProfile {
  commanderName: string;
  level: number;
  xp: number;
  xpToNext: number;
  shards: number;
  warpTickets: number;
  starlightDust: number;
  streakDays: number;
  bestStreak: number;
  streakShields: number;
  encounterPoints: number;
  maxEncounterPoints: number;
  seasonLevel: number;
  seasonXp: number;
  claimedSeasonLevels: number[];
  pity4: number;
  pity5: number;
  equippedTheme: string;
  equippedTitle: string;
  equippedFrame: string;
  unlockedCosmetics: string[];
  checkInDay: number;
  lastCheckInCycle: string | null;
  totalQuestsCompleted: number;
  totalFocusMinutes: number;
  totalWarps: number;
}

export interface AppSettings {
  dailyResetHour: number;
  weeklyResetWeekday: number;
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
  schemaVersion: number;
  profile: PlayerProfile;
  settings: AppSettings;
  /** Bonus percent added to today's progress from Reserve redemptions. */
  dailyReservePercent: number;
  weeklyActivityPoints: number;
  lastDailyCycle: string;
  lastWeeklyCycle: string;
  dailyChests: MilestoneChest[];
  weeklyChests: MilestoneChest[];
  campaigns: Campaign[];
  quests: Quest[];
  irlRewards: IrlReward[];
  history: DailyHistoryEntry[];
}

export interface UpsertQuestPayload {
  id: string | null;
  title: string;
  description: string;
  kind: QuestKind;
  campaignId: string | null;
  realm: Realm;
  rarity: number;
  activityPoints: number;
  targetCount: number;
  subObjectives: string[];
  focusMinutes: number;
  dueDate: string | null;
  repeat: RepeatRule | null;
  slot: Slot;
  reminderTime: string | null;
}

export interface UpsertCampaignPayload {
  id: string | null;
  title: string;
  subtitle: string;
  realm: Realm;
  rarity: number;
  accentColor: string;
  arcBonusShards: number;
}

export interface UpsertIrlRewardPayload {
  id: string | null;
  title: string;
  description: string;
  icon: string;
  costShards: number;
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

export type TabId = "today" | "week" | "story" | "shop" | "profile";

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
  nextChestPercent: number | null;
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
