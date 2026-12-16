import { AppState, Quest } from "../types/quests";
import { cycleDay } from "./dates";
import { DEFAULT_THEME } from "./catalog";
import { defaultDailyChests, defaultSettings, defaultWeeklyChests } from "./seed";

type Loose = Record<string, any>;

function migrateQuest(q: Loose, resetHour: number, today: string): Quest {
  const kind = q.kind ?? "daily";
  let completedDay: string | null = q.completedDay ?? null;
  if (!completedDay && q.completedAt) {
    const at = new Date(q.completedAt);
    completedDay = Number.isNaN(at.getTime()) ? today : cycleDay(at, resetHour);
  }
  return {
    id: String(q.id),
    title: q.title ?? "Mission",
    description: q.description ?? "",
    kind,
    campaignId: q.campaignId ?? null,
    realm: q.realm ?? "personal",
    rarity: q.rarity ?? 3,
    activityPoints: q.activityPoints ?? 20,
    xpReward: q.xpReward ?? 70,
    shardReward: q.shardReward ?? 30,
    targetCount: q.targetCount ?? 1,
    currentCount: q.currentCount ?? 0,
    subObjectives: Array.isArray(q.subObjectives) ? q.subObjectives : [],
    focusMinutes: q.focusMinutes ?? 25,
    dueDate: q.dueDate ?? null,
    repeat: kind === "daily" ? q.repeat ?? { type: "daily" } : null,
    slot: q.slot ?? "anytime",
    reminderTime: q.reminderTime ?? null,
    completedDay,
    completedAt: q.completedAt ?? null,
    claimedAt: q.claimedAt ?? null,
    createdAt: q.createdAt ?? new Date(0).toISOString(),
  };
}

/** Bring any earlier saved shape (Rust v1, browser v1/v2) up to schema 3. */
export function migrate(raw: unknown, now: Date): AppState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Save data is not valid");
  const s = raw as Loose;
  if (!s.profile || !Array.isArray(s.quests)) throw new Error("Save data is missing required fields");

  const settings = { ...defaultSettings(true), ...(s.settings ?? {}) };
  const resetHour = settings.dailyResetHour;
  const today = cycleDay(now, resetHour);
  const profile = { ...s.profile };
  const wasOld = (s.schemaVersion ?? 1) < 3;

  if (wasOld && (profile.equippedTheme === "clean-light" || !profile.equippedTheme)) {
    profile.equippedTheme = DEFAULT_THEME;
  }
  const unlocked: string[] = Array.isArray(profile.unlockedCosmetics) ? [...profile.unlockedCosmetics] : [];
  if (!unlocked.includes("theme-night-ops")) unlocked.unshift("theme-night-ops");
  profile.unlockedCosmetics = unlocked;
  if (wasOld && profile.equippedTitle === "Daily Planner") profile.equippedTitle = "Rookie";

  const dailyChests =
    Array.isArray(s.dailyChests) && s.dailyChests.length === 5 ? s.dailyChests : defaultDailyChests();
  const weeklyChests =
    Array.isArray(s.weeklyChests) && s.weeklyChests.length === 4 ? s.weeklyChests : defaultWeeklyChests();

  return {
    schemaVersion: 3,
    profile,
    settings,
    dailyReservePercent: s.dailyReservePercent ?? 0,
    weeklyActivityPoints: s.weeklyActivityPoints ?? 0,
    lastDailyCycle: s.lastDailyCycle ?? today,
    lastWeeklyCycle: s.lastWeeklyCycle ?? today,
    dailyChests,
    weeklyChests,
    campaigns: Array.isArray(s.campaigns) ? s.campaigns : [],
    quests: s.quests.map((q: Loose) => migrateQuest(q, resetHour, today)),
    irlRewards: Array.isArray(s.irlRewards) ? s.irlRewards : [],
    history: Array.isArray(s.history) ? s.history : [],
  };
}
