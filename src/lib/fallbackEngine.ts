import {
  ActionResponse,
  AppSettings,
  AppState,
  CapsuleStatus,
  CosmeticItem,
  MilestoneChest,
  RewardBundle,
  UpsertCampaignPayload,
  UpsertIrlRewardPayload,
  UpsertQuestPayload,
  WarpPullResponse,
  WarpResultItem,
} from "../types/quests";

const STORAGE_KEY = "quests_planner_v2";

export const COSMETIC_CATALOG: CosmeticItem[] = [
  {
    id: "theme-clean-light",
    name: "Daylight",
    description: "Crisp light calendar theme with cobalt blue and teal accents.",
    kind: "theme",
    rarity: 3,
    value: "clean-light",
  },
  {
    id: "theme-slate-dark",
    name: "Midnight Slate",
    description: "4★ Clean dark planner mode for late-night study sessions.",
    kind: "theme",
    rarity: 4,
    value: "slate-dark",
  },
  {
    id: "theme-sage-forest",
    name: "Sage Planner",
    description: "4★ Calm botanical paper palette with emerald highlights.",
    kind: "theme",
    rarity: 4,
    value: "sage-forest",
  },
  {
    id: "theme-sunset-coral",
    name: "Coral Studio",
    description: "5★ Warm editorial paper theme with terracotta accents.",
    kind: "theme",
    rarity: 5,
    value: "sunset-coral",
  },
  {
    id: "theme-lavender-ink",
    name: "Indigo Desk",
    description: "5★ Minimalist indigo and violet planner theme.",
    kind: "theme",
    rarity: 5,
    value: "lavender-ink",
  },
  {
    id: "title-starter",
    name: "Daily Planner",
    description: "Default badge for getting started with daily routines.",
    kind: "title",
    rarity: 3,
    value: "Daily Planner",
  },
  {
    id: "title-scholar",
    name: "Focused Student",
    description: "For consistent study blocks, courses, and lecture notes.",
    kind: "title",
    rarity: 3,
    value: "Focused Student",
  },
  {
    id: "title-tactician",
    name: "Time Blocker",
    description: "4★ Badge for disciplined deep-focus timer sessions.",
    kind: "title",
    rarity: 4,
    value: "Time Blocker",
  },
  {
    id: "title-architect",
    name: "Project Builder",
    description: "4★ Badge for shipping milestones and personal projects.",
    kind: "title",
    rarity: 4,
    value: "Project Builder",
  },
  {
    id: "title-slayer",
    name: "Deadline Crusher",
    description: "5★ Badge earned for relentless consistency.",
    kind: "title",
    rarity: 5,
    value: "Deadline Crusher",
  },
  {
    id: "title-master",
    name: "Habit Master",
    description: "5★ Apex title for long daily streaks and completed projects.",
    kind: "title",
    rarity: 5,
    value: "Habit Master",
  },
  {
    id: "frame-standard",
    name: "Minimal Ring",
    description: "Clean rounded profile border.",
    kind: "frame",
    rarity: 3,
    value: "frame-standard",
  },
  {
    id: "frame-cobalt",
    name: "Cobalt Ring",
    description: "4★ Crisp cobalt blue accent border.",
    kind: "frame",
    rarity: 4,
    value: "frame-cobalt",
  },
  {
    id: "frame-amber",
    name: "Amber Trim",
    description: "4★ Warm gold-tinted profile ring.",
    kind: "frame",
    rarity: 4,
    value: "frame-amber",
  },
  {
    id: "frame-rose",
    name: "Coral Ring",
    description: "5★ Bold coral-accented avatar border.",
    kind: "frame",
    rarity: 5,
    value: "frame-rose",
  },
  {
    id: "frame-prism",
    name: "Indigo Crest",
    description: "5★ Deep violet-indigo highlight border.",
    kind: "frame",
    rarity: 5,
    value: "frame-prism",
  },
  {
    id: "item-gem-pack",
    name: "Bonus Gem Pack",
    description: "Instant reward pack granting +25 Gems.",
    kind: "consumable",
    rarity: 3,
    value: "shards:25",
  },
  {
    id: "item-streak-shield",
    name: "Streak Shield",
    description: "4★ Grace token that protects your daily streak if you miss a day.",
    kind: "consumable",
    rarity: 4,
    value: "shield:1",
  },
];

function cycleDate(resetHour: number): string {
  const now = new Date();
  const shifted = new Date(now.getTime() - resetHour * 3600_000);
  return shifted.toISOString().slice(0, 10);
}

function defaultDailyChests(): MilestoneChest[] {
  return [
    { threshold: 20, tier: "Chest I", shards: 15, xp: 25, tickets: 0, claimed: false },
    { threshold: 40, tier: "Chest II", shards: 20, xp: 35, tickets: 0, claimed: false },
    { threshold: 60, tier: "Chest III", shards: 25, xp: 45, tickets: 0, claimed: false },
    { threshold: 80, tier: "Chest IV", shards: 30, xp: 60, tickets: 0, claimed: false },
    { threshold: 100, tier: "Grand Chest", shards: 50, xp: 100, tickets: 1, claimed: false },
  ];
}

function defaultWeeklyChests(): MilestoneChest[] {
  return [
    { threshold: 125, tier: "Weekly Box I", shards: 40, xp: 80, tickets: 0, claimed: false },
    { threshold: 250, tier: "Weekly Box II", shards: 60, xp: 120, tickets: 1, claimed: false },
    { threshold: 375, tier: "Weekly Box III", shards: 80, xp: 160, tickets: 1, claimed: false },
    { threshold: 500, tier: "Weekly Grand Box", shards: 120, xp: 240, tickets: 2, claimed: false },
  ];
}

function createSeed(): AppState {
  const nowIso = new Date().toISOString();
  const today = cycleDate(4);
  return {
    schemaVersion: 1,
    profile: {
      commanderName: "Planner",
      level: 1,
      xp: 0,
      xpToNext: 100,
      shards: 180,
      warpTickets: 3,
      starlightDust: 20,
      streakDays: 1,
      bestStreak: 1,
      streakShields: 1,
      encounterPoints: 1,
      maxEncounterPoints: 4,
      seasonLevel: 1,
      seasonXp: 0,
      claimedSeasonLevels: [],
      pity4: 0,
      pity5: 0,
      equippedTheme: "clean-light",
      equippedTitle: "Daily Planner",
      equippedFrame: "frame-standard",
      unlockedCosmetics: ["theme-clean-light", "title-starter", "frame-standard"],
      checkInDay: 0,
      lastCheckInCycle: null,
      totalQuestsCompleted: 0,
      totalFocusMinutes: 0,
      totalWarps: 0,
    },
    settings: {
      dailyResetHour: 4,
      weeklyResetWeekday: 0,
      dailyCapsuleEnabled: true,
      focusCapsuleEnabled: true,
    },
    dailyActivityPoints: 0,
    weeklyActivityPoints: 0,
    lastDailyCycle: today,
    lastWeeklyCycle: today,
    dailyChests: defaultDailyChests(),
    weeklyChests: defaultWeeklyChests(),
    campaigns: [
      {
        id: "camp-course-dsa",
        title: "Algorithms & Data Structures",
        subtitle: "Course • Semester Study Plan",
        realm: "course",
        rarity: 5,
        accentColor: "#2563EB",
        arcBonusShards: 200,
        arcBonusClaimed: false,
        archived: false,
        createdAt: nowIso,
      },
      {
        id: "camp-project-mvp",
        title: "Ship Portfolio App v1",
        subtitle: "Project • Release Checklist",
        realm: "project",
        rarity: 4,
        accentColor: "#0D9488",
        arcBonusShards: 160,
        arcBonusClaimed: false,
        archived: false,
        createdAt: nowIso,
      },
    ],
    quests: [
      {
        id: "daily-deep-study",
        title: "Deep Focus Sprint (25m)",
        description: "Complete one distraction-free study or coding timer block.",
        kind: "daily",
        campaignId: null,
        realm: "course",
        rarity: 4,
        activityPoints: 40,
        xpReward: 50,
        shardReward: 20,
        targetCount: 1,
        currentCount: 0,
        subObjectives: [],
        focusMinutes: 25,
        dueDate: null,
        completedAt: null,
        claimedAt: null,
        createdAt: nowIso,
      },
      {
        id: "daily-notes-review",
        title: "Active Recall & Notes Review",
        description: "Review today's flashcards or summarize key lecture takeaways.",
        kind: "daily",
        campaignId: null,
        realm: "course",
        rarity: 3,
        activityPoints: 20,
        xpReward: 30,
        shardReward: 15,
        targetCount: 1,
        currentCount: 0,
        subObjectives: [],
        focusMinutes: 15,
        dueDate: null,
        completedAt: null,
        claimedAt: null,
        createdAt: nowIso,
      },
      {
        id: "daily-project-commit",
        title: "Advance Active Project",
        description: "Make measurable progress on a code, design, or writing task.",
        kind: "daily",
        campaignId: null,
        realm: "project",
        rarity: 4,
        activityPoints: 40,
        xpReward: 45,
        shardReward: 20,
        targetCount: 1,
        currentCount: 0,
        subObjectives: [],
        focusMinutes: 30,
        dueDate: null,
        completedAt: null,
        claimedAt: null,
        createdAt: nowIso,
      },
      {
        id: "daily-hydration-move",
        title: "Walk & Hydrate Break",
        description: "Step away from screens for 15 minutes and drink water.",
        kind: "daily",
        campaignId: null,
        realm: "health",
        rarity: 3,
        activityPoints: 20,
        xpReward: 25,
        shardReward: 10,
        targetCount: 1,
        currentCount: 0,
        subObjectives: [],
        focusMinutes: 15,
        dueDate: null,
        completedAt: null,
        claimedAt: null,
        createdAt: nowIso,
      },
      {
        id: "weekly-boss-lectures",
        title: "Finish 3 Course Modules",
        description: "Complete lectures and practice problems across your active courses.",
        kind: "weekly",
        campaignId: null,
        realm: "course",
        rarity: 5,
        activityPoints: 150,
        xpReward: 180,
        shardReward: 65,
        targetCount: 3,
        currentCount: 0,
        subObjectives: [],
        focusMinutes: 45,
        dueDate: null,
        completedAt: null,
        claimedAt: null,
        createdAt: nowIso,
      },
      {
        id: "weekly-ship-milestone",
        title: "Project Milestone Checkpoints",
        description: "Deliver 2 concrete features or project deliverables this week.",
        kind: "weekly",
        campaignId: null,
        realm: "project",
        rarity: 4,
        activityPoints: 150,
        xpReward: 150,
        shardReward: 50,
        targetCount: 2,
        currentCount: 0,
        subObjectives: [],
        focusMinutes: 40,
        dueDate: null,
        completedAt: null,
        claimedAt: null,
        createdAt: nowIso,
      },
      {
        id: "camp-q-trees",
        title: "Module 1: Trees & Graph Traversal",
        description: "Master BFS, DFS, and shortest-path implementations.",
        kind: "story",
        campaignId: "camp-course-dsa",
        realm: "course",
        rarity: 5,
        activityPoints: 0,
        xpReward: 160,
        shardReward: 60,
        targetCount: 1,
        currentCount: 0,
        subObjectives: [
          {
            id: "sub-tree-1",
            title: "Watch lecture & annotate BFS/DFS slides",
            completed: false,
            bankedEncounter: false,
          },
          {
            id: "sub-tree-2",
            title: "Solve 3 tree traversal practice problems",
            completed: false,
            bankedEncounter: false,
          },
        ],
        focusMinutes: 45,
        dueDate: null,
        completedAt: null,
        claimedAt: null,
        createdAt: nowIso,
      },
    ],
    irlRewards: [
      {
        id: "irl-gaming",
        title: "1 Hour Guilt-Free Gaming",
        description: "Uninterrupted session on your favorite game.",
        icon: "gamepad",
        costShards: 100,
        redemptionCount: 0,
        lastRedeemedAt: null,
      },
      {
        id: "irl-coffee",
        title: "Specialty Coffee / Boba Run",
        description: "Treat yourself to a favorite drink outside.",
        icon: "coffee",
        costShards: 140,
        redemptionCount: 0,
        lastRedeemedAt: null,
      },
      {
        id: "irl-episode",
        title: "Show / Anime Episode Break",
        description: "Watch an episode guilt-free after clearing daily tasks.",
        icon: "tv",
        costShards: 75,
        redemptionCount: 0,
        lastRedeemedAt: null,
      },
    ],
    history: [{ cycleDate: today, activityPoints: 0, questsCompleted: 0, focusMinutes: 0 }],
  };
}

function readState(): AppState {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as AppState;
    } catch {
      // ignore corrupted browser preview data
    }
  }
  const seed = createSeed();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  return seed;
}

function writeState(state: AppState): AppState {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  return state;
}

function applyBundle(state: AppState, bundle: RewardBundle): void {
  state.profile.shards += bundle.shards;
  state.profile.warpTickets += bundle.tickets;
  state.profile.starlightDust += bundle.dust;
  state.profile.streakShields += bundle.shields;
  state.profile.xp += bundle.xp;
  while (state.profile.xp >= state.profile.xpToNext) {
    state.profile.xp -= state.profile.xpToNext;
    state.profile.level += 1;
    bundle.levelsGained += 1;
    state.profile.shards += 40;
    bundle.shards += 40;
    state.profile.xpToNext = 100 + (state.profile.level - 1) * 40;
  }
  if (state.profile.seasonLevel < 30) {
    state.profile.seasonXp += bundle.seasonXp;
    while (state.profile.seasonXp >= 200 && state.profile.seasonLevel < 30) {
      state.profile.seasonXp -= 200;
      state.profile.seasonLevel += 1;
      bundle.seasonLevelsGained += 1;
    }
  }
}

export const fallbackBridge = {
  async getState(): Promise<AppState> {
    return readState();
  },
  async getCosmeticCatalog(): Promise<CosmeticItem[]> {
    return COSMETIC_CATALOG;
  },
  async upsertQuest(payload: UpsertQuestPayload): Promise<AppState> {
    const state = readState();
    const id = payload.id ?? `q-${crypto.randomUUID()}`;
    const existing = state.quests.find((q) => q.id === id);
    const subs = payload.subObjectives
      .map((t) => t.trim())
      .filter(Boolean)
      .map((title, idx) => ({
        id: existing?.subObjectives[idx]?.id ?? `sub-${crypto.randomUUID()}`,
        title,
        completed: existing?.subObjectives[idx]?.completed ?? false,
        bankedEncounter: existing?.subObjectives[idx]?.bankedEncounter ?? false,
      }));
    const item = {
      id,
      title: payload.title.trim(),
      description: payload.description.trim(),
      kind: payload.kind,
      campaignId: payload.campaignId,
      realm: payload.realm,
      rarity: payload.rarity,
      activityPoints: payload.activityPoints,
      xpReward: 40 + payload.rarity * 10,
      shardReward: 15 + payload.rarity * 5,
      targetCount: Math.max(1, payload.targetCount),
      currentCount: existing ? Math.min(existing.currentCount, payload.targetCount) : 0,
      subObjectives: subs,
      focusMinutes: Math.max(5, payload.focusMinutes),
      dueDate: payload.dueDate,
      completedAt: existing?.completedAt ?? null,
      claimedAt: existing?.claimedAt ?? null,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    if (existing) {
      Object.assign(existing, item);
    } else {
      state.quests.push(item);
    }
    return writeState(state);
  },
  async deleteQuest(questId: string): Promise<AppState> {
    const state = readState();
    state.quests = state.quests.filter((q) => q.id !== questId);
    return writeState(state);
  },
  async toggleQuestStep(questId: string, delta: number): Promise<AppState> {
    const state = readState();
    const q = state.quests.find((item) => item.id === questId);
    if (q && !q.claimedAt) {
      q.currentCount =
        delta === 0
          ? q.currentCount >= q.targetCount
            ? 0
            : q.targetCount
          : Math.max(0, Math.min(q.targetCount, q.currentCount + delta));
      q.completedAt = q.currentCount >= q.targetCount ? new Date().toISOString() : null;
    }
    return writeState(state);
  },
  async toggleSubObjective(questId: string, subId: string): Promise<AppState> {
    const state = readState();
    const q = state.quests.find((item) => item.id === questId);
    const sub = q?.subObjectives.find((s) => s.id === subId);
    if (q && sub && !q.claimedAt) {
      sub.completed = !sub.completed;
      if (sub.completed && !sub.bankedEncounter && (q.kind === "story" || q.kind === "side")) {
        sub.bankedEncounter = true;
        if (state.profile.encounterPoints < state.profile.maxEncounterPoints) {
          state.profile.encounterPoints += 1;
        }
      }
      const allDone = q.subObjectives.every((s) => s.completed);
      q.currentCount = allDone ? q.targetCount : 0;
      q.completedAt = allDone ? new Date().toISOString() : null;
    }
    return writeState(state);
  },
  async redeemEncounterPoint(): Promise<ActionResponse> {
    const state = readState();
    if (state.profile.encounterPoints <= 0) throw new Error("No Bonus Points available");
    state.profile.encounterPoints -= 1;
    state.dailyActivityPoints = Math.min(100, state.dailyActivityPoints + 25);
    const rewards: RewardBundle = {
      title: "Bonus Point Applied",
      xp: 20,
      seasonXp: 25,
      shards: 10,
      tickets: 0,
      dust: 0,
      shields: 0,
      levelsGained: 0,
      seasonLevelsGained: 0,
      claimedLabels: ["+25 Daily Progress Pts"],
    };
    applyBundle(state, rewards);
    return { state: writeState(state), rewards };
  },
  async claimQuest(questId: string): Promise<ActionResponse> {
    const state = readState();
    const q = state.quests.find((item) => item.id === questId);
    if (!q || !q.completedAt || q.claimedAt) throw new Error("Cannot claim quest");
    q.claimedAt = new Date().toISOString();
    if (q.kind === "daily") {
      state.dailyActivityPoints = Math.min(100, state.dailyActivityPoints + q.activityPoints);
    } else if (q.kind === "weekly") {
      state.weeklyActivityPoints = Math.min(500, state.weeklyActivityPoints + q.activityPoints);
    }
    const rewards: RewardBundle = {
      title: "Task Completed",
      xp: q.xpReward,
      seasonXp: q.kind === "weekly" ? 110 : 35,
      shards: q.shardReward,
      tickets: 0,
      dust: 0,
      shields: 0,
      levelsGained: 0,
      seasonLevelsGained: 0,
      claimedLabels: [q.title],
    };
    applyBundle(state, rewards);
    return { state: writeState(state), rewards };
  },
  async claimChest(isWeekly: boolean, threshold: number): Promise<ActionResponse> {
    const state = readState();
    const list = isWeekly ? state.weeklyChests : state.dailyChests;
    const pts = isWeekly ? state.weeklyActivityPoints : state.dailyActivityPoints;
    const chest = list.find((c) => c.threshold === threshold);
    if (!chest || chest.claimed || pts < chest.threshold) throw new Error("Chest locked");
    chest.claimed = true;
    const rewards: RewardBundle = {
      title: chest.tier,
      xp: chest.xp,
      seasonXp: isWeekly ? 120 : 40,
      shards: chest.shards,
      tickets: chest.tickets,
      dust: 0,
      shields: 0,
      levelsGained: 0,
      seasonLevelsGained: 0,
      claimedLabels: [`${chest.tier} (${chest.threshold} pts)`],
    };
    applyBundle(state, rewards);
    return { state: writeState(state), rewards };
  },
  async claimAll(): Promise<ActionResponse> {
    const state = readState();
    const rewards: RewardBundle = {
      title: "All Rewards Claimed",
      xp: 0,
      seasonXp: 0,
      shards: 0,
      tickets: 0,
      dust: 0,
      shields: 0,
      levelsGained: 0,
      seasonLevelsGained: 0,
      claimedLabels: [],
    };
    for (const q of state.quests) {
      if (q.completedAt && !q.claimedAt) {
        q.claimedAt = new Date().toISOString();
        rewards.xp += q.xpReward;
        rewards.shards += q.shardReward;
        rewards.seasonXp += q.kind === "weekly" ? 110 : 40;
        rewards.claimedLabels.push(q.title);
        if (q.kind === "daily") {
          state.dailyActivityPoints = Math.min(100, state.dailyActivityPoints + q.activityPoints);
        } else if (q.kind === "weekly") {
          state.weeklyActivityPoints = Math.min(500, state.weeklyActivityPoints + q.activityPoints);
        }
      }
    }
    for (const c of state.dailyChests) {
      if (!c.claimed && state.dailyActivityPoints >= c.threshold) {
        c.claimed = true;
        rewards.xp += c.xp;
        rewards.shards += c.shards;
        rewards.tickets += c.tickets;
        rewards.seasonXp += 40;
        rewards.claimedLabels.push(c.tier);
      }
    }
    for (const c of state.weeklyChests) {
      if (!c.claimed && state.weeklyActivityPoints >= c.threshold) {
        c.claimed = true;
        rewards.xp += c.xp;
        rewards.shards += c.shards;
        rewards.tickets += c.tickets;
        rewards.seasonXp += 120;
        rewards.claimedLabels.push(c.tier);
      }
    }
    if (rewards.claimedLabels.length === 0) return { state, rewards: null };
    applyBundle(state, rewards);
    return { state: writeState(state), rewards };
  },
  async claimCheckIn(): Promise<ActionResponse> {
    const state = readState();
    const day = (state.profile.checkInDay % 7) + 1;
    state.profile.checkInDay = day;
    state.profile.lastCheckInCycle = state.lastDailyCycle;
    const rewards: RewardBundle = {
      title: `Day ${day} Check-In`,
      xp: 25,
      seasonXp: 40,
      shards: day === 7 ? 100 : 35,
      tickets: day === 3 || day === 7 ? 1 : 0,
      dust: 0,
      shields: day === 5 ? 1 : 0,
      levelsGained: 0,
      seasonLevelsGained: 0,
      claimedLabels: [`Login Day ${day}`],
    };
    applyBundle(state, rewards);
    return { state: writeState(state), rewards };
  },
  async claimSeasonTier(level: number): Promise<ActionResponse> {
    const state = readState();
    state.profile.claimedSeasonLevels.push(level);
    const rewards: RewardBundle = {
      title: `Season Pass Tier ${level}`,
      xp: 0,
      seasonXp: 0,
      shards: 25 + level * 3,
      tickets: level % 5 === 0 ? 1 : 0,
      dust: level % 3 === 0 ? 15 : 0,
      shields: level % 10 === 0 ? 1 : 0,
      levelsGained: 0,
      seasonLevelsGained: 0,
      claimedLabels: [`Season Pass Lv.${level}`],
    };
    applyBundle(state, rewards);
    return { state: writeState(state), rewards };
  },
  async upsertCampaign(payload: UpsertCampaignPayload): Promise<AppState> {
    const state = readState();
    const id = payload.id ?? `camp-${crypto.randomUUID()}`;
    const existing = state.campaigns.find((c) => c.id === id);
    if (existing) {
      Object.assign(existing, payload);
    } else {
      state.campaigns.push({
        ...payload,
        id,
        arcBonusClaimed: false,
        archived: false,
        createdAt: new Date().toISOString(),
      });
    }
    return writeState(state);
  },
  async deleteCampaign(campaignId: string): Promise<AppState> {
    const state = readState();
    state.campaigns = state.campaigns.filter((c) => c.id !== campaignId);
    state.quests = state.quests.filter((q) => q.campaignId !== campaignId);
    return writeState(state);
  },
  async claimCampaignBonus(campaignId: string): Promise<ActionResponse> {
    const state = readState();
    const camp = state.campaigns.find((c) => c.id === campaignId);
    if (!camp || camp.arcBonusClaimed) throw new Error("Bonus unavailable");
    camp.arcBonusClaimed = true;
    const rewards: RewardBundle = {
      title: `Project Completed: ${camp.title}`,
      xp: 180,
      seasonXp: 200,
      shards: camp.arcBonusShards,
      tickets: 1,
      dust: 0,
      shields: 0,
      levelsGained: 0,
      seasonLevelsGained: 0,
      claimedLabels: [`${camp.title} Completion`],
    };
    applyBundle(state, rewards);
    return { state: writeState(state), rewards };
  },
  async upsertIrlReward(payload: UpsertIrlRewardPayload): Promise<AppState> {
    const state = readState();
    const id = payload.id ?? `irl-${crypto.randomUUID()}`;
    const existing = state.irlRewards.find((r) => r.id === id);
    if (existing) {
      Object.assign(existing, payload);
    } else {
      state.irlRewards.push({
        ...payload,
        id,
        redemptionCount: 0,
        lastRedeemedAt: null,
      });
    }
    return writeState(state);
  },
  async deleteIrlReward(rewardId: string): Promise<AppState> {
    const state = readState();
    state.irlRewards = state.irlRewards.filter((r) => r.id !== rewardId);
    return writeState(state);
  },
  async redeemIrlReward(rewardId: string): Promise<AppState> {
    const state = readState();
    const r = state.irlRewards.find((item) => item.id === rewardId);
    if (!r) throw new Error("Reward not found");
    if (state.profile.shards < r.costShards) throw new Error(`Need ${r.costShards} Gems`);
    state.profile.shards -= r.costShards;
    r.redemptionCount += 1;
    r.lastRedeemedAt = new Date().toISOString();
    return writeState(state);
  },
  async convertShardsToTickets(count: number): Promise<AppState> {
    const state = readState();
    const cost = count * 160;
    if (state.profile.shards < cost) throw new Error(`Need ${cost} Gems`);
    state.profile.shards -= cost;
    state.profile.warpTickets += count;
    return writeState(state);
  },
  async performWarp(count: number): Promise<WarpPullResponse> {
    const state = readState();
    const pulls = count >= 10 ? 10 : 1;
    if (state.profile.warpTickets < pulls) throw new Error(`Need ${pulls} Ticket(s)`);
    state.profile.warpTickets -= pulls;
    state.profile.totalWarps += pulls;
    const results: WarpResultItem[] = [];
    for (let i = 0; i < pulls; i++) {
      state.profile.pity5 += 1;
      state.profile.pity4 += 1;
      const roll = Math.random();
      const rarity =
        state.profile.pity5 >= 50 || roll < 0.02
          ? 5
          : state.profile.pity4 >= 10 || roll < 0.14
            ? 4
            : 3;
      if (rarity === 5) {
        state.profile.pity5 = 0;
        state.profile.pity4 = 0;
      } else if (rarity === 4) {
        state.profile.pity4 = 0;
      }
      const pool = COSMETIC_CATALOG.filter((c) => c.rarity === rarity);
      const item = pool[Math.floor(Math.random() * pool.length)];
      let isNew = false;
      let dustAwarded = 0;
      let bonusShards = 0;
      let bonusShields = 0;
      if (item.kind === "consumable") {
        if (item.value.startsWith("shards:")) {
          bonusShards = 25;
          state.profile.shards += 25;
        } else {
          bonusShields = 1;
          state.profile.streakShields += 1;
        }
      } else if (!state.profile.unlockedCosmetics.includes(item.id)) {
        state.profile.unlockedCosmetics.push(item.id);
        isNew = true;
      } else {
        dustAwarded = rarity === 5 ? 100 : rarity === 4 ? 30 : 10;
        state.profile.starlightDust += dustAwarded;
      }
      results.push({ item, isNew, dustAwarded, bonusShards, bonusShields });
    }
    return { results, state: writeState(state) };
  },
  async equipCosmetic(itemId: string): Promise<AppState> {
    const state = readState();
    const item = COSMETIC_CATALOG.find((c) => c.id === itemId);
    if (!item) throw new Error("Item not found");
    if (item.kind === "theme") state.profile.equippedTheme = item.value;
    if (item.kind === "title") state.profile.equippedTitle = item.value;
    if (item.kind === "frame") state.profile.equippedFrame = item.value;
    return writeState(state);
  },
  async buyDustItem(sku: string): Promise<ActionResponse> {
    const state = readState();
    if (sku === "streak-shield") {
      if (state.profile.starlightDust < 40) throw new Error("Need 40 Tokens");
      state.profile.starlightDust -= 40;
      state.profile.streakShields += 1;
      return {
        state: writeState(state),
        rewards: {
          title: "Streak Shield Acquired",
          xp: 0,
          seasonXp: 0,
          shards: 0,
          tickets: 0,
          dust: 0,
          shields: 1,
          levelsGained: 0,
          seasonLevelsGained: 0,
          claimedLabels: ["+1 Streak Shield"],
        },
      };
    }
    if (state.profile.starlightDust < 50) throw new Error("Need 50 Tokens");
    state.profile.starlightDust -= 50;
    state.profile.warpTickets += 1;
    return {
      state: writeState(state),
      rewards: {
        title: "Ticket Exchanged",
        xp: 0,
        seasonXp: 0,
        shards: 0,
        tickets: 1,
        dust: 0,
        shields: 0,
        levelsGained: 0,
        seasonLevelsGained: 0,
        claimedLabels: ["+1 Draw Ticket"],
      },
    };
  },
  async completeFocusSession(questId: string | null, minutes: number): Promise<ActionResponse> {
    const state = readState();
    state.profile.totalFocusMinutes += minutes;
    if (questId) {
      const q = state.quests.find((item) => item.id === questId);
      if (q && !q.claimedAt && q.currentCount < q.targetCount) {
        q.currentCount += 1;
        if (q.currentCount >= q.targetCount) q.completedAt = new Date().toISOString();
      }
    }
    const rewards: RewardBundle = {
      title: "Focus Session Complete",
      xp: minutes * 2,
      seasonXp: minutes * 2,
      shards: Math.max(5, Math.floor(minutes / 2)),
      tickets: 0,
      dust: 0,
      shields: 0,
      levelsGained: 0,
      seasonLevelsGained: 0,
      claimedLabels: [`${minutes} min Deep Focus`],
    };
    applyBundle(state, rewards);
    return { state: writeState(state), rewards };
  },
  async updateSettings(settings: AppSettings, commanderName: string | null): Promise<AppState> {
    const state = readState();
    state.settings = settings;
    if (commanderName && commanderName.trim()) {
      state.profile.commanderName = commanderName.trim();
    }
    return writeState(state);
  },
  async exportStateJson(): Promise<string> {
    return JSON.stringify(readState(), null, 2);
  },
  async importStateJson(json: string): Promise<AppState> {
    const parsed = JSON.parse(json) as AppState;
    return writeState(parsed);
  },
  async getCapsuleStatus(): Promise<CapsuleStatus> {
    return {
      supported: false,
      sdkInt: 0,
      notificationsEnabled: false,
      promotedNotificationsEnabled: false,
      platform: "web-preview",
    };
  },
};
