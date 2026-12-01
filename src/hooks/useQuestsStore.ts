import { useCallback, useEffect, useState } from "react";
import { capsuleApi, questsApi } from "../lib/bridge";
import {
  ActionResponse,
  AppSettings,
  AppState,
  CapsuleStatus,
  CosmeticItem,
  RewardBundle,
  UpsertCampaignPayload,
  UpsertIrlRewardPayload,
  UpsertQuestPayload,
  WarpPullResponse,
} from "../types/quests";

export function formatCountdownToReset(resetHour: number, isWeekly = false, resetWeekday = 0): string {
  const now = new Date();
  const target = new Date(now);
  target.setHours(resetHour, 0, 0, 0);

  if (!isWeekly) {
    if (now >= target) {
      target.setDate(target.getDate() + 1);
    }
  } else {
    // JS getDay(): 0=Sun..6=Sat; convert to 0=Mon..6=Sun
    const jsCurrent = (now.getDay() + 6) % 7;
    let delta = (resetWeekday - jsCurrent + 7) % 7;
    if (delta === 0 && now >= target) {
      delta = 7;
    }
    target.setDate(target.getDate() + delta);
  }

  const diffMs = Math.max(0, target.getTime() - now.getTime());
  const totalMins = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  if (days > 0) return `${days}d ${hours}h`;
  return `${hours}h ${mins}m`;
}

export function useQuestsStore() {
  const [state, setState] = useState<AppState | null>(null);
  const [catalog, setCatalog] = useState<CosmeticItem[]>([]);
  const [capsuleStatus, setCapsuleStatus] = useState<CapsuleStatus | null>(null);
  const [rewardBurst, setRewardBurst] = useState<RewardBundle | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(id);
  }, [toast]);

  const refresh = useCallback(async () => {
    try {
      const [s, cat, cap] = await Promise.all([
        questsApi.getState(),
        questsApi.getCosmeticCatalog(),
        capsuleApi.getStatus(),
      ]);
      setState(s);
      setCatalog(cat);
      setCapsuleStatus(cap);
    } catch (err) {
      showToast(String(err));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Apply equipped theme attribute to document root
  useEffect(() => {
    if (!state) return;
    document.documentElement.setAttribute("data-theme", state.profile.equippedTheme || "clean-light");
  }, [state]);

  // Sync Android Daily Activity Capsule whenever points or toggle change
  useEffect(() => {
    if (!state || !capsuleStatus?.supported) return;
    if (!state.settings.dailyCapsuleEnabled) {
      void capsuleApi.clearDailyActivityCapsule();
      return;
    }
    const nextChest = state.dailyChests.find((c) => !c.claimed && c.threshold > state.dailyActivityPoints);
    const resetText = `Resets in ${formatCountdownToReset(state.settings.dailyResetHour)}`;
    void capsuleApi.updateDailyActivityCapsule({
      points: state.dailyActivityPoints,
      maxPoints: 100,
      nextChestPoints: nextChest ? nextChest.threshold : null,
      resetText,
      streakDays: state.profile.streakDays,
    });
  }, [
    state,
    capsuleStatus?.supported,
    state?.dailyActivityPoints,
    state?.settings.dailyCapsuleEnabled,
    state?.settings.dailyResetHour,
    state?.profile.streakDays,
  ]);

  const handleActionResponse = useCallback((resp: ActionResponse) => {
    setState(resp.state);
    if (resp.rewards) {
      setRewardBurst(resp.rewards);
    }
    return resp;
  }, []);

  const runSafe = useCallback(
    async <T,>(fn: () => Promise<T>): Promise<T | null> => {
      try {
        return await fn();
      } catch (err) {
        showToast(err instanceof Error ? err.message : String(err));
        return null;
      }
    },
    [showToast]
  );

  return {
    state,
    catalog,
    capsuleStatus,
    rewardBurst,
    setRewardBurst,
    toast,
    showToast,
    loading,
    refresh,
    refreshCapsuleStatus: async () => {
      const cap = await capsuleApi.getStatus();
      setCapsuleStatus(cap);
      return cap;
    },
    requestCapsulePermissions: async () => {
      const cap = await capsuleApi.requestPermissions();
      setCapsuleStatus(cap);
      return cap;
    },
    upsertQuest: (payload: UpsertQuestPayload) =>
      runSafe(async () => setState(await questsApi.upsertQuest(payload))),
    deleteQuest: (id: string) => runSafe(async () => setState(await questsApi.deleteQuest(id))),
    toggleQuestStep: (id: string, delta: number) =>
      runSafe(async () => setState(await questsApi.toggleQuestStep(id, delta))),
    toggleSubObjective: (questId: string, subId: string) =>
      runSafe(async () => setState(await questsApi.toggleSubObjective(questId, subId))),
    redeemEncounterPoint: () =>
      runSafe(async () => handleActionResponse(await questsApi.redeemEncounterPoint())),
    claimQuest: (id: string) =>
      runSafe(async () => handleActionResponse(await questsApi.claimQuest(id))),
    claimChest: (isWeekly: boolean, threshold: number) =>
      runSafe(async () => handleActionResponse(await questsApi.claimChest(isWeekly, threshold))),
    claimAll: () =>
      runSafe(async () => {
        const res = handleActionResponse(await questsApi.claimAll());
        if (!res.rewards) showToast("No completed quests or chests ready to claim");
        return res;
      }),
    claimCheckIn: () =>
      runSafe(async () => handleActionResponse(await questsApi.claimCheckIn())),
    claimSeasonTier: (level: number) =>
      runSafe(async () => handleActionResponse(await questsApi.claimSeasonTier(level))),
    upsertCampaign: (payload: UpsertCampaignPayload) =>
      runSafe(async () => setState(await questsApi.upsertCampaign(payload))),
    deleteCampaign: (id: string) =>
      runSafe(async () => setState(await questsApi.deleteCampaign(id))),
    claimCampaignBonus: (id: string) =>
      runSafe(async () => handleActionResponse(await questsApi.claimCampaignBonus(id))),
    upsertIrlReward: (payload: UpsertIrlRewardPayload) =>
      runSafe(async () => setState(await questsApi.upsertIrlReward(payload))),
    deleteIrlReward: (id: string) =>
      runSafe(async () => setState(await questsApi.deleteIrlReward(id))),
    redeemIrlReward: (id: string) =>
      runSafe(async () => {
        const next = await questsApi.redeemIrlReward(id);
        setState(next);
        showToast("IRL Reward redeemed! Enjoy your break!");
      }),
    convertShardsToTickets: (count: number) =>
      runSafe(async () => {
        setState(await questsApi.convertShardsToTickets(count));
        showToast(`Exchanged for +${count} Draw Ticket${count > 1 ? "s" : ""}`);
      }),
    performWarp: (count: number): Promise<WarpPullResponse | null> =>
      runSafe(async () => {
        const res = await questsApi.performWarp(count);
        setState(res.state);
        return res;
      }),
    equipCosmetic: (itemId: string) =>
      runSafe(async () => setState(await questsApi.equipCosmetic(itemId))),
    buyDustItem: (sku: string) =>
      runSafe(async () => handleActionResponse(await questsApi.buyDustItem(sku))),
    completeFocusSession: (questId: string | null, minutes: number) =>
      runSafe(async () =>
        handleActionResponse(await questsApi.completeFocusSession(questId, minutes))
      ),
    updateSettings: (settings: AppSettings, commanderName: string | null) =>
      runSafe(async () => {
        setState(await questsApi.updateSettings(settings, commanderName));
        showToast("Planner preferences saved");
      }),
    exportStateJson: () => runSafe(() => questsApi.exportStateJson()),
    importStateJson: (json: string) =>
      runSafe(async () => {
        setState(await questsApi.importStateJson(json));
        showToast("Backup restored successfully");
      }),
  };
}
