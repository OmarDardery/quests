import { AppState, Quest, RewardBundle } from "../types/quests";
import { MAX_SHIELDS } from "./catalog";

export const BOUNTY_MULTIPLIER = 1.5;
export const SEASON_MAX = 30;
export const SEASON_XP_PER_LEVEL = 200;

export function emptyBundle(title: string): RewardBundle {
  return { title, xp: 0, seasonXp: 0, shards: 0, tickets: 0, dust: 0, shields: 0, levelsGained: 0, seasonLevelsGained: 0, claimedLabels: [] };
}

export function xpToNextFor(level: number): number {
  return 100 + (level - 1) * 40;
}

/** Grants a bundle to the profile, rolling XP into levels (+40 Gems each) and season tiers. */
export function applyBundle(state: AppState, bundle: RewardBundle): void {
  const p = state.profile;
  p.shards += bundle.shards;
  p.warpTickets += bundle.tickets;
  p.starlightDust += bundle.dust;
  p.streakShields = Math.min(MAX_SHIELDS, p.streakShields + bundle.shields);
  p.xp += bundle.xp;
  while (p.xp >= p.xpToNext) {
    p.xp -= p.xpToNext;
    p.level += 1;
    bundle.levelsGained += 1;
    p.shards += 40;
    bundle.shards += 40;
    p.xpToNext = xpToNextFor(p.level);
  }
  if (p.seasonLevel < SEASON_MAX) {
    p.seasonXp += bundle.seasonXp;
    while (p.seasonXp >= SEASON_XP_PER_LEVEL && p.seasonLevel < SEASON_MAX) {
      p.seasonXp -= SEASON_XP_PER_LEVEL;
      p.seasonLevel += 1;
      bundle.seasonLevelsGained += 1;
    }
  }
}

export function missionPayout(q: Quest, bounty: boolean): RewardBundle {
  const m = bounty ? BOUNTY_MULTIPLIER : 1;
  const b = emptyBundle(bounty ? "Bounty Collected" : "Mission Passed");
  b.xp = Math.round(q.xpReward * m);
  b.shards = Math.round(q.shardReward * m);
  b.seasonXp = q.kind === "weekly" ? 110 : 35;
  b.claimedLabels = [q.title];
  return b;
}
