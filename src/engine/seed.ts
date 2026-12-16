import { AppState, MilestoneChest, Quest, RepeatRule, Slot } from "../types/quests";
import { cycleDay, weekKey } from "./dates";
import { DEFAULT_THEME } from "./catalog";

export type StarterPack = "student" | "work" | "home" | "fitness" | "blank";

export const DAILY_CHEST_THRESHOLDS = [20, 40, 60, 80, 100];

export function defaultDailyChests(): MilestoneChest[] {
  return [
    { threshold: 20, tier: "Crate I", shards: 15, xp: 25, tickets: 0, claimed: false },
    { threshold: 40, tier: "Crate II", shards: 20, xp: 35, tickets: 0, claimed: false },
    { threshold: 60, tier: "Crate III", shards: 25, xp: 45, tickets: 0, claimed: false },
    { threshold: 80, tier: "Crate IV", shards: 30, xp: 60, tickets: 0, claimed: false },
    { threshold: 100, tier: "Grand Crate", shards: 50, xp: 100, tickets: 1, claimed: false },
  ];
}

export function defaultWeeklyChests(): MilestoneChest[] {
  return [
    { threshold: 125, tier: "Weekly Box I", shards: 40, xp: 80, tickets: 0, claimed: false },
    { threshold: 250, tier: "Weekly Box II", shards: 60, xp: 120, tickets: 1, claimed: false },
    { threshold: 375, tier: "Weekly Box III", shards: 80, xp: 160, tickets: 1, claimed: false },
    { threshold: 500, tier: "Weekly Grand Box", shards: 120, xp: 240, tickets: 2, claimed: false },
  ];
}

export function rewardsForRarity(rarity: number): { xp: number; shards: number } {
  const r = Math.min(5, Math.max(3, rarity));
  return { xp: 40 + r * 10, shards: 15 + r * 5 };
}

let seq = 0;
export function newId(prefix: string): string {
  const rnd =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${rnd}`;
}

interface Spec {
  title: string;
  description?: string;
  kind?: Quest["kind"];
  realm?: Quest["realm"];
  rarity?: number;
  points?: number;
  repeat?: RepeatRule | null;
  slot?: Slot;
  target?: number;
  focus?: number;
  objectives?: string[];
  campaignId?: string | null;
}

export function buildQuest(spec: Spec, nowIso: string): Quest {
  const kind = spec.kind ?? "daily";
  const rarity = spec.rarity ?? 3;
  const { xp, shards } = rewardsForRarity(rarity);
  return {
    id: newId("q"),
    title: spec.title,
    description: spec.description ?? "",
    kind,
    campaignId: spec.campaignId ?? null,
    realm: spec.realm ?? "personal",
    rarity,
    activityPoints: spec.points ?? (kind === "weekly" ? 150 : 20),
    xpReward: kind === "weekly" ? xp * 2 : xp,
    shardReward: kind === "weekly" ? shards * 2 : shards,
    targetCount: spec.target ?? 1,
    currentCount: 0,
    subObjectives: (spec.objectives ?? []).map((t) => ({
      id: newId("sub"), title: t, completed: false, bankedEncounter: false,
    })),
    focusMinutes: spec.focus ?? 25,
    dueDate: null,
    repeat: kind === "daily" ? spec.repeat ?? { type: "daily" } : null,
    slot: spec.slot ?? "anytime",
    reminderTime: null,
    completedDay: null,
    completedAt: null,
    claimedAt: null,
    createdAt: nowIso,
  };
}

const W = (days: number[]): RepeatRule => ({ type: "weekdays", days });

function packSpecs(pack: StarterPack, today: string): Spec[] {
  const every = (n: number): RepeatRule => ({ type: "interval", every: n, anchor: today });
  switch (pack) {
    case "student":
      return [
        { title: "Review lecture notes", realm: "course", slot: "morning", rarity: 3, points: 20, focus: 20 },
        { title: "Deep study sprint", realm: "course", slot: "afternoon", rarity: 4, points: 40, focus: 45 },
        { title: "Flashcards", realm: "course", slot: "evening", rarity: 3, points: 20, focus: 15 },
        { title: "Walk & hydrate", realm: "health", slot: "anytime", rarity: 3, points: 20, focus: 15 },
        { title: "Plan tomorrow", realm: "personal", slot: "evening", rarity: 3, points: 10, focus: 5, repeat: W([0, 1, 2, 3, 6]) },
        { title: "Finish 3 course modules", kind: "weekly", realm: "course", rarity: 5, target: 3, focus: 45 },
      ];
    case "work":
      return [
        { title: "Inbox zero", realm: "career", slot: "morning", rarity: 3, points: 20, focus: 20, repeat: W([0, 1, 2, 3, 4]) },
        { title: "Deep work block", realm: "project", slot: "morning", rarity: 4, points: 40, focus: 50, repeat: W([0, 1, 2, 3, 4]) },
        { title: "Update task board", realm: "career", slot: "afternoon", rarity: 3, points: 20, focus: 10, repeat: W([0, 1, 2, 3, 4]) },
        { title: "Stretch break", realm: "health", slot: "afternoon", rarity: 3, points: 10, focus: 5 },
        { title: "Shutdown ritual", realm: "personal", slot: "evening", rarity: 3, points: 10, focus: 10, repeat: W([0, 1, 2, 3, 4]) },
        { title: "Ship 2 deliverables", kind: "weekly", realm: "project", rarity: 4, target: 2, focus: 60 },
      ];
    case "home":
      return [
        { title: "Make the bed", realm: "personal", slot: "morning", rarity: 3, points: 10, focus: 5 },
        { title: "Dishes", realm: "personal", slot: "evening", rarity: 3, points: 20, focus: 15 },
        { title: "Laundry run", realm: "personal", slot: "afternoon", rarity: 4, points: 30, focus: 30, repeat: W([2, 5]) },
        { title: "Water the plants", realm: "personal", slot: "morning", rarity: 3, points: 10, focus: 5, repeat: every(3) },
        { title: "Take out the trash", realm: "personal", slot: "evening", rarity: 3, points: 10, focus: 5, repeat: W([0, 3]) },
        { title: "Pay the bills", realm: "personal", slot: "anytime", rarity: 5, points: 40, focus: 20, repeat: { type: "monthly", day: 1 } },
        { title: "10-minute tidy", realm: "personal", slot: "evening", rarity: 3, points: 20, focus: 10 },
        { title: "Deep clean one room", kind: "weekly", realm: "personal", rarity: 4, target: 1, focus: 45 },
      ];
    case "fitness":
      return [
        { title: "Morning mobility", realm: "health", slot: "morning", rarity: 3, points: 20, focus: 10 },
        { title: "Strength session", realm: "health", slot: "afternoon", rarity: 5, points: 40, focus: 45, repeat: W([0, 2, 4]) },
        { title: "Cardio run", realm: "health", slot: "morning", rarity: 4, points: 40, focus: 30, repeat: W([1, 3, 5]) },
        { title: "Drink 2L water", realm: "health", slot: "anytime", rarity: 3, points: 20, target: 4, focus: 5 },
        { title: "Log meals", realm: "health", slot: "evening", rarity: 3, points: 20, focus: 5 },
        { title: "Hit 4 workouts", kind: "weekly", realm: "health", rarity: 5, target: 4, focus: 45 },
      ];
    case "blank":
      return [];
  }
}

export function createInitialState(now: Date, pack: StarterPack, name: string): AppState {
  const nowIso = now.toISOString();
  const resetHour = 4;
  const today = cycleDay(now, resetHour);
  const quests = packSpecs(pack, today).map((s) => buildQuest(s, nowIso));

  const campaigns: AppState["campaigns"] = [];
  if (pack !== "blank") {
    const id = newId("camp");
    campaigns.push({
      id, title: "Operation: Level Up", subtitle: "Your first story arc", realm: "personal", rarity: 4,
      accentColor: "#FF8A1F", arcBonusShards: 160, arcBonusClaimed: false, archived: false, createdAt: nowIso,
    });
    quests.push(
      buildQuest({ title: "Set up your mission board", kind: "story", campaignId: id, rarity: 3,
        objectives: ["Add one mission of your own", "Set a reminder time on a mission"] }, nowIso),
      buildQuest({ title: "Clear your first full day", kind: "story", campaignId: id, rarity: 4,
        objectives: ["Reach 100% on Today", "Open the Grand Crate"] }, nowIso),
    );
  }

  return {
    schemaVersion: 3,
    profile: {
      commanderName: name.trim() || "Operator",
      level: 1, xp: 0, xpToNext: 100,
      shards: 180, warpTickets: 3, starlightDust: 20,
      streakDays: 0, bestStreak: 0, streakShields: 2,
      encounterPoints: 1, maxEncounterPoints: 4,
      seasonLevel: 1, seasonXp: 0, claimedSeasonLevels: [],
      pity4: 0, pity5: 0,
      equippedTheme: DEFAULT_THEME, equippedTitle: "Rookie", equippedFrame: "frame-standard",
      unlockedCosmetics: ["theme-night-ops", "theme-clean-light", "title-starter", "frame-standard"],
      checkInDay: 0, lastCheckInCycle: null,
      totalQuestsCompleted: 0, totalFocusMinutes: 0, totalWarps: 0,
    },
    settings: defaultSettings(false),
    dailyReservePercent: 0,
    weeklyActivityPoints: 0,
    lastDailyCycle: today,
    lastWeeklyCycle: weekKey(now, resetHour, 0),
    dailyChests: defaultDailyChests(),
    weeklyChests: defaultWeeklyChests(),
    campaigns,
    quests,
    irlRewards: [
      { id: newId("irl"), title: "1 hour guilt-free gaming", description: "Uninterrupted session on your favourite game.", icon: "gamepad", costShards: 100, redemptionCount: 0, lastRedeemedAt: null },
      { id: newId("irl"), title: "Specialty coffee run", description: "Treat yourself to a favourite drink.", icon: "coffee", costShards: 140, redemptionCount: 0, lastRedeemedAt: null },
      { id: newId("irl"), title: "Episode break", description: "One episode, zero guilt.", icon: "tv", costShards: 75, redemptionCount: 0, lastRedeemedAt: null },
    ],
    history: [],
  };
}

export function defaultSettings(onboarded: boolean): AppState["settings"] {
  return {
    dailyResetHour: 4,
    weeklyResetWeekday: 0,
    dailyCapsuleEnabled: true,
    focusCapsuleEnabled: true,
    remindersEnabled: true,
    eodWarningEnabled: true,
    eodWarningHours: 3,
    soundsEnabled: false,
    hapticsEnabled: true,
    onboarded,
  };
}
