import { Quest } from "../types/quests";

export function makeQuest(over: Partial<Quest> = {}): Quest {
  return {
    id: over.id ?? "q1",
    title: "Mission",
    description: "",
    kind: "daily",
    campaignId: null,
    realm: "personal",
    rarity: 3,
    activityPoints: 20,
    xpReward: 70,
    shardReward: 30,
    targetCount: 1,
    currentCount: 0,
    subObjectives: [],
    focusMinutes: 25,
    dueDate: null,
    repeat: { type: "daily" },
    slot: "anytime",
    reminderTime: null,
    completedDay: null,
    completedAt: null,
    claimedAt: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    ...over,
  };
}

import { AppState } from "../types/quests";
import { createInitialState } from "./seed";

export function makeState(now: Date, quests: Quest[] = []): AppState {
  const s = createInitialState(now, "blank", "Tester");
  s.settings.onboarded = true;
  s.quests = quests;
  return s;
}
