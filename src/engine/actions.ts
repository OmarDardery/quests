import {
  AppSettings, AppState, Quest, RewardBundle, UpsertCampaignPayload, UpsertIrlRewardPayload,
  UpsertQuestPayload, WarpResultItem,
} from "../types/quests";
import { COSMETIC_CATALOG } from "./catalog";
import { cycleDay } from "./dates";
import { dailyProgress, isBounty } from "./progress";
import { applyBundle, emptyBundle, missionPayout } from "./rewards";
import { newId, rewardsForRarity } from "./seed";

export type GameEvent = "mission-passed" | "day-cleared" | "level-up" | "chest-ready";

export interface ActionResult {
  state: AppState;
  rewards: RewardBundle | null;
  events: GameEvent[];
}

const clone = (s: AppState): AppState => structuredClone(s);
const done = (state: AppState, rewards: RewardBundle | null = null, events: GameEvent[] = []): ActionResult => ({
  state, rewards, events,
});

function findQuest(state: AppState, id: string): Quest {
  const q = state.quests.find((x) => x.id === id);
  if (!q) throw new Error("Mission not found");
  return q;
}

function todayOf(state: AppState, now: Date) {
  return cycleDay(now, state.settings.dailyResetHour);
}

function historyEntry(state: AppState, day: string) {
  let e = state.history.find((h) => h.cycleDate === day);
  if (!e) {
    e = { cycleDate: day, activityPoints: 0, questsCompleted: 0, focusMinutes: 0 };
    state.history.push(e);
    state.history.sort((a, b) => a.cycleDate.localeCompare(b.cycleDate));
    if (state.history.length > 120) state.history.splice(0, state.history.length - 120);
  }
  return e;
}

function readyChestCount(state: AppState, now: Date): number {
  const p = dailyProgress(state, now);
  if (p.restDay && state.dailyReservePercent === 0) return 0;
  return state.dailyChests.filter((c) => !c.claimed && p.percent >= c.threshold).length;
}

/** Marks a mission passed and grants its payout. Mutates `s` (already a clone). */
function passMission(s: AppState, now: Date, q: Quest): ActionResult {
  const before = dailyProgress(s, now);
  const chestsBefore = readyChestCount(s, now);
  const bounty = isBounty(q, now, s.settings.dailyResetHour);
  const iso = now.toISOString();
  const day = todayOf(s, now);

  q.currentCount = q.targetCount;
  q.subObjectives.forEach((o) => (o.completed = true));
  q.completedAt = iso;
  q.claimedAt = iso;
  q.completedDay = day;

  if (q.kind === "weekly") s.weeklyActivityPoints = Math.min(500, s.weeklyActivityPoints + q.activityPoints);
  s.profile.totalQuestsCompleted += 1;
  historyEntry(s, day).questsCompleted += 1;

  const rewards = missionPayout(q, bounty);
  applyBundle(s, rewards);

  const after = dailyProgress(s, now);
  historyEntry(s, day).activityPoints = after.percent;
  const events: GameEvent[] = ["mission-passed"];
  if (!after.restDay && before.percent < 100 && after.percent >= 100) events.push("day-cleared");
  if (readyChestCount(s, now) > chestsBefore) events.push("chest-ready");
  if (rewards.levelsGained > 0) events.push("level-up");
  return done(s, rewards, events);
}

export function completeMission(state: AppState, now: Date, id: string): ActionResult {
  const s = clone(state);
  const q = findQuest(s, id);
  if (q.claimedAt) throw new Error("Mission already passed");
  return passMission(s, now, q);
}

export function stepMission(state: AppState, now: Date, id: string, delta: number): ActionResult {
  const s = clone(state);
  const q = findQuest(s, id);
  if (q.claimedAt) throw new Error("Mission already passed");
  q.currentCount = Math.max(0, Math.min(q.targetCount, q.currentCount + delta));
  if (q.currentCount >= q.targetCount) return passMission(s, now, q);
  return done(s);
}

export function toggleObjective(state: AppState, now: Date, questId: string, subId: string): ActionResult {
  const s = clone(state);
  const q = findQuest(s, questId);
  if (q.claimedAt) throw new Error("Mission already passed");
  const sub = q.subObjectives.find((o) => o.id === subId);
  if (!sub) throw new Error("Objective not found");
  sub.completed = !sub.completed;
  if (sub.completed && !sub.bankedEncounter && (q.kind === "story" || q.kind === "side")) {
    sub.bankedEncounter = true;
    s.profile.encounterPoints = Math.min(s.profile.maxEncounterPoints, s.profile.encounterPoints + 1);
  }
  if (q.subObjectives.length > 0 && q.subObjectives.every((o) => o.completed)) return passMission(s, now, q);
  return done(s);
}

function openChest(s: AppState, isWeekly: boolean, threshold: number, now: Date): RewardBundle {
  const list = isWeekly ? s.weeklyChests : s.dailyChests;
  const chest = list.find((c) => c.threshold === threshold);
  if (!chest) throw new Error("Crate not found");
  if (chest.claimed) throw new Error("Crate already opened");
  const progress = isWeekly ? s.weeklyActivityPoints : dailyProgress(s, now).percent;
  if (progress < chest.threshold) throw new Error("Crate still locked");
  chest.claimed = true;
  const b = emptyBundle(chest.tier);
  b.xp = chest.xp;
  b.shards = chest.shards;
  b.tickets = chest.tickets;
  b.seasonXp = isWeekly ? 120 : 40;
  b.claimedLabels = [chest.tier];
  return b;
}

function mergeInto(total: RewardBundle, b: RewardBundle) {
  total.xp += b.xp; total.shards += b.shards; total.tickets += b.tickets; total.seasonXp += b.seasonXp;
  total.dust += b.dust; total.shields += b.shields; total.claimedLabels.push(...b.claimedLabels);
}

export function claimChest(state: AppState, now: Date, isWeekly: boolean, threshold: number): ActionResult {
  const s = clone(state);
  const b = openChest(s, isWeekly, threshold, now);
  applyBundle(s, b);
  return done(s, b, b.levelsGained ? ["level-up"] : []);
}

export function claimAllChests(state: AppState, now: Date, isWeekly = false): ActionResult {
  const s = clone(state);
  const total = emptyBundle(isWeekly ? "Weekly Boxes Opened" : "Crates Opened");
  const list = isWeekly ? s.weeklyChests : s.dailyChests;
  const progress = isWeekly ? s.weeklyActivityPoints : dailyProgress(s, now).percent;
  for (const c of list) {
    if (!c.claimed && progress >= c.threshold) mergeInto(total, openChest(s, isWeekly, c.threshold, now));
  }
  if (total.claimedLabels.length === 0) throw new Error("No crates ready yet");
  applyBundle(s, total);
  return done(s, total, total.levelsGained ? ["level-up"] : []);
}

export const RESERVE_PERCENT = 25;

export function redeemReserve(state: AppState, now: Date): ActionResult {
  const s = clone(state);
  if (s.profile.encounterPoints <= 0) throw new Error("No Reserve charges left");
  if (dailyProgress(s, now).percent >= 100) throw new Error("Today is already at 100%");
  const before = dailyProgress(s, now);
  s.profile.encounterPoints -= 1;
  s.dailyReservePercent += RESERVE_PERCENT;
  const b = emptyBundle("Reserve Deployed");
  b.xp = 20; b.seasonXp = 25; b.shards = 10;
  b.claimedLabels = [`+${RESERVE_PERCENT}% today`];
  applyBundle(s, b);
  const after = dailyProgress(s, now);
  const events: GameEvent[] = [];
  if (before.percent < 100 && after.percent >= 100) events.push("day-cleared");
  return done(s, b, events);
}

export function claimCheckIn(state: AppState, now: Date): ActionResult {
  const s = clone(state);
  const day = todayOf(s, now);
  if (s.profile.lastCheckInCycle === day) throw new Error("Already checked in today");
  const n = (s.profile.checkInDay % 7) + 1;
  s.profile.checkInDay = n;
  s.profile.lastCheckInCycle = day;
  const b = emptyBundle(`Day ${n} Check-in`);
  b.xp = 25; b.seasonXp = 40;
  b.shards = n === 7 ? 100 : 35;
  b.tickets = n === 3 || n === 7 ? 1 : 0;
  b.shields = n === 5 ? 1 : 0;
  b.claimedLabels = [`Check-in day ${n}`];
  applyBundle(s, b);
  return done(s, b);
}

export function claimSeasonTier(state: AppState, _now: Date, level: number): ActionResult {
  const s = clone(state);
  if (level > s.profile.seasonLevel) throw new Error("Tier not reached yet");
  if (s.profile.claimedSeasonLevels.includes(level)) throw new Error("Tier already claimed");
  s.profile.claimedSeasonLevels.push(level);
  const b = emptyBundle(`Season Tier ${level}`);
  b.shards = 25 + level * 3;
  b.tickets = level % 5 === 0 ? 1 : 0;
  b.dust = level % 3 === 0 ? 15 : 0;
  b.shields = level % 10 === 0 ? 1 : 0;
  b.claimedLabels = [`Season tier ${level}`];
  applyBundle(s, b);
  return done(s, b);
}

export function claimCampaignBonus(state: AppState, _now: Date, id: string): ActionResult {
  const s = clone(state);
  const c = s.campaigns.find((x) => x.id === id);
  if (!c) throw new Error("Story not found");
  if (c.arcBonusClaimed) throw new Error("Bonus already collected");
  const missions = s.quests.filter((q) => q.campaignId === id);
  if (missions.length === 0 || missions.some((q) => !q.claimedAt)) throw new Error("Finish every mission in this story first");
  c.arcBonusClaimed = true;
  const b = emptyBundle(`Story Complete: ${c.title}`);
  b.xp = 180; b.seasonXp = 200; b.shards = c.arcBonusShards; b.tickets = 1;
  b.claimedLabels = [c.title];
  applyBundle(s, b);
  return done(s, b, b.levelsGained ? ["level-up"] : []);
}

export function upsertQuest(state: AppState, now: Date, p: UpsertQuestPayload): ActionResult {
  const s = clone(state);
  const title = p.title.trim();
  if (!title) throw new Error("Give the mission a name");
  const existing = p.id ? s.quests.find((q) => q.id === p.id) : undefined;
  const rarity = Math.min(5, Math.max(3, Math.round(p.rarity)));
  const { xp, shards } = rewardsForRarity(rarity);
  const mult = p.kind === "weekly" ? 2 : 1;
  const target = Math.max(1, Math.round(p.targetCount));
  const subs = p.subObjectives.map((t) => t.trim()).filter(Boolean).map((t, i) => {
    const prev = existing?.subObjectives[i];
    return prev && prev.title === t ? prev : { id: newId("sub"), title: t, completed: false, bankedEncounter: false };
  });
  const q: Quest = {
    id: existing?.id ?? newId("q"),
    title,
    description: p.description.trim(),
    kind: p.kind,
    campaignId: p.kind === "story" ? p.campaignId : null,
    realm: p.realm,
    rarity,
    activityPoints: Math.max(5, Math.round(p.activityPoints)),
    xpReward: xp * mult,
    shardReward: shards * mult,
    targetCount: target,
    currentCount: existing ? Math.min(existing.currentCount, target) : 0,
    subObjectives: subs,
    focusMinutes: Math.max(5, Math.round(p.focusMinutes)),
    dueDate: p.kind === "side" ? p.dueDate : null,
    repeat: p.kind === "daily" ? p.repeat ?? { type: "daily" } : null,
    slot: p.slot,
    reminderTime: p.reminderTime || null,
    completedDay: existing?.completedDay ?? null,
    completedAt: existing?.completedAt ?? null,
    claimedAt: existing?.claimedAt ?? null,
    createdAt: existing?.createdAt ?? now.toISOString(),
  };
  if (existing) Object.assign(existing, q);
  else s.quests.push(q);
  return done(s);
}

export function quickAdd(state: AppState, now: Date, title: string, kind: "daily" | "side"): ActionResult {
  return upsertQuest(state, now, {
    id: null, title, description: "", kind, campaignId: null, realm: "personal", rarity: 3,
    activityPoints: 20, targetCount: 1, subObjectives: [], focusMinutes: 25,
    dueDate: kind === "side" ? todayOf(state, now) : null,
    repeat: kind === "daily" ? { type: "daily" } : null, slot: "anytime", reminderTime: null,
  });
}

export function deleteQuest(state: AppState, _now: Date, id: string): ActionResult {
  const s = clone(state);
  s.quests = s.quests.filter((q) => q.id !== id);
  return done(s);
}

export function upsertCampaign(state: AppState, now: Date, p: UpsertCampaignPayload): ActionResult {
  const s = clone(state);
  if (!p.title.trim()) throw new Error("Give the story a name");
  const existing = p.id ? s.campaigns.find((c) => c.id === p.id) : undefined;
  if (existing) Object.assign(existing, { ...p, id: existing.id, title: p.title.trim() });
  else s.campaigns.push({ ...p, title: p.title.trim(), id: newId("camp"), arcBonusClaimed: false, archived: false, createdAt: now.toISOString() });
  return done(s);
}

export function deleteCampaign(state: AppState, _now: Date, id: string): ActionResult {
  const s = clone(state);
  s.campaigns = s.campaigns.filter((c) => c.id !== id);
  s.quests = s.quests.filter((q) => q.campaignId !== id);
  return done(s);
}

export function upsertIrlReward(state: AppState, _now: Date, p: UpsertIrlRewardPayload): ActionResult {
  const s = clone(state);
  if (!p.title.trim()) throw new Error("Give the reward a name");
  const existing = p.id ? s.irlRewards.find((r) => r.id === p.id) : undefined;
  const cost = Math.max(1, Math.round(p.costShards));
  if (existing) Object.assign(existing, { ...p, id: existing.id, costShards: cost });
  else s.irlRewards.push({ ...p, costShards: cost, id: newId("irl"), redemptionCount: 0, lastRedeemedAt: null });
  return done(s);
}

export function deleteIrlReward(state: AppState, _now: Date, id: string): ActionResult {
  const s = clone(state);
  s.irlRewards = s.irlRewards.filter((r) => r.id !== id);
  return done(s);
}

export function redeemIrlReward(state: AppState, now: Date, id: string): ActionResult {
  const s = clone(state);
  const r = s.irlRewards.find((x) => x.id === id);
  if (!r) throw new Error("Reward not found");
  if (s.profile.shards < r.costShards) throw new Error(`Need ${r.costShards - s.profile.shards} more Gems`);
  s.profile.shards -= r.costShards;
  r.redemptionCount += 1;
  r.lastRedeemedAt = now.toISOString();
  return done(s);
}

export const GEMS_PER_TICKET = 160;

export function convertShardsToTickets(state: AppState, _now: Date, count: number): ActionResult {
  const s = clone(state);
  const cost = count * GEMS_PER_TICKET;
  if (count < 1) throw new Error("Pick at least one ticket");
  if (s.profile.shards < cost) throw new Error(`Need ${cost} Gems`);
  s.profile.shards -= cost;
  s.profile.warpTickets += count;
  return done(s);
}

export interface WarpResult extends ActionResult {
  results: WarpResultItem[];
}

export function performWarp(state: AppState, _now: Date, count: number, rng: () => number): WarpResult {
  const s = clone(state);
  const pulls = count >= 10 ? 10 : 1;
  const p = s.profile;
  if (p.warpTickets < pulls) throw new Error(`Need ${pulls} ticket${pulls > 1 ? "s" : ""}`);
  p.warpTickets -= pulls;
  p.totalWarps += pulls;
  const results: WarpResultItem[] = [];
  for (let i = 0; i < pulls; i++) {
    p.pity5 += 1;
    p.pity4 += 1;
    const roll = rng();
    const rarity = p.pity5 >= 50 || roll < 0.02 ? 5 : p.pity4 >= 10 || roll < 0.14 ? 4 : 3;
    if (rarity === 5) { p.pity5 = 0; p.pity4 = 0; } else if (rarity === 4) p.pity4 = 0;
    const pool = COSMETIC_CATALOG.filter((c) => c.rarity === rarity);
    const item = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
    const r: WarpResultItem = { item, isNew: false, dustAwarded: 0, bonusShards: 0, bonusShields: 0 };
    if (item.kind === "consumable") {
      if (item.value.startsWith("shards:")) { r.bonusShards = 25; p.shards += 25; }
      else { r.bonusShields = 1; p.streakShields = Math.min(3, p.streakShields + 1); }
    } else if (!p.unlockedCosmetics.includes(item.id)) {
      p.unlockedCosmetics.push(item.id);
      r.isNew = true;
    } else {
      r.dustAwarded = rarity === 5 ? 100 : rarity === 4 ? 30 : 10;
      p.starlightDust += r.dustAwarded;
    }
    results.push(r);
  }
  return { ...done(s), results };
}

export function equipCosmetic(state: AppState, _now: Date, itemId: string): ActionResult {
  const s = clone(state);
  const item = COSMETIC_CATALOG.find((c) => c.id === itemId);
  if (!item) throw new Error("Item not found");
  if (!s.profile.unlockedCosmetics.includes(itemId)) throw new Error("You don't own this yet");
  if (item.kind === "theme") s.profile.equippedTheme = item.value;
  if (item.kind === "title") s.profile.equippedTitle = item.value;
  if (item.kind === "frame") s.profile.equippedFrame = item.value;
  return done(s);
}

export const DUST_PRICES = { "streak-shield": 40, ticket: 50 } as const;

export function buyDustItem(state: AppState, _now: Date, sku: keyof typeof DUST_PRICES): ActionResult {
  const s = clone(state);
  const price = DUST_PRICES[sku];
  if (s.profile.starlightDust < price) throw new Error(`Need ${price} Dust`);
  if (sku === "streak-shield" && s.profile.streakShields >= 3) throw new Error("Shields are full (3/3)");
  s.profile.starlightDust -= price;
  const b = emptyBundle(sku === "ticket" ? "Ticket Exchanged" : "Shield Acquired");
  if (sku === "ticket") b.tickets = 1; else b.shields = 1;
  b.claimedLabels = [b.title];
  applyBundle(s, b);
  return done(s, b);
}

export function completeFocusSession(state: AppState, now: Date, questId: string | null, minutes: number): ActionResult {
  let s = clone(state);
  const mins = Math.max(1, Math.round(minutes));
  s.profile.totalFocusMinutes += mins;
  historyEntry(s, todayOf(s, now)).focusMinutes += mins;
  const b = emptyBundle("Focus Complete");
  b.xp = mins * 2; b.seasonXp = mins * 2; b.shards = Math.max(5, Math.floor(mins / 2));
  b.claimedLabels = [`${mins} min focus`];
  applyBundle(s, b);
  const events: GameEvent[] = b.levelsGained ? ["level-up"] : [];
  if (questId) {
    const q = s.quests.find((x) => x.id === questId);
    if (q && !q.claimedAt) {
      const r = stepMission(s, now, questId, 1);
      s = r.state;
      if (r.rewards) {
        mergeInto(b, r.rewards);
        events.push(...r.events);
      }
    }
  }
  return done(s, b, events);
}

export function updateSettings(state: AppState, _now: Date, settings: AppSettings, name: string | null): ActionResult {
  const s = clone(state);
  s.settings = { ...settings, dailyResetHour: Math.min(12, Math.max(0, Math.round(settings.dailyResetHour))) };
  if (name && name.trim()) s.profile.commanderName = name.trim().slice(0, 24);
  return done(s);
}
