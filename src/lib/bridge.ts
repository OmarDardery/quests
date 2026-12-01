import { invoke } from "@tauri-apps/api/core";
import { listen, UnlistenFn } from "@tauri-apps/api/event";
import {
  ActionResponse,
  AppSettings,
  AppState,
  CapsuleActionEvent,
  CapsuleStatus,
  CosmeticItem,
  UpsertCampaignPayload,
  UpsertIrlRewardPayload,
  UpsertQuestPayload,
  WarpPullResponse,
} from "../types/quests";
import { fallbackBridge } from "./fallbackEngine";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export const questsApi = {
  getState: (): Promise<AppState> =>
    isTauriRuntime() ? invoke("get_state") : fallbackBridge.getState(),

  getCosmeticCatalog: (): Promise<CosmeticItem[]> =>
    isTauriRuntime() ? invoke("get_cosmetic_catalog") : fallbackBridge.getCosmeticCatalog(),

  upsertQuest: (payload: UpsertQuestPayload): Promise<AppState> =>
    isTauriRuntime()
      ? invoke("upsert_quest_cmd", { payload })
      : fallbackBridge.upsertQuest(payload),

  deleteQuest: (questId: string): Promise<AppState> =>
    isTauriRuntime()
      ? invoke("delete_quest_cmd", { questId })
      : fallbackBridge.deleteQuest(questId),

  toggleQuestStep: (questId: string, delta: number): Promise<AppState> =>
    isTauriRuntime()
      ? invoke("toggle_quest_step_cmd", { questId, delta })
      : fallbackBridge.toggleQuestStep(questId, delta),

  toggleSubObjective: (questId: string, subId: string): Promise<AppState> =>
    isTauriRuntime()
      ? invoke("toggle_sub_objective_cmd", { questId, subId })
      : fallbackBridge.toggleSubObjective(questId, subId),

  redeemEncounterPoint: (): Promise<ActionResponse> =>
    isTauriRuntime()
      ? invoke("redeem_encounter_point_cmd")
      : fallbackBridge.redeemEncounterPoint(),

  claimQuest: (questId: string): Promise<ActionResponse> =>
    isTauriRuntime()
      ? invoke("claim_quest_cmd", { questId })
      : fallbackBridge.claimQuest(questId),

  claimChest: (isWeekly: boolean, threshold: number): Promise<ActionResponse> =>
    isTauriRuntime()
      ? invoke("claim_chest_cmd", { isWeekly, threshold })
      : fallbackBridge.claimChest(isWeekly, threshold),

  claimAll: (): Promise<ActionResponse> =>
    isTauriRuntime() ? invoke("claim_all_cmd") : fallbackBridge.claimAll(),

  claimCheckIn: (): Promise<ActionResponse> =>
    isTauriRuntime() ? invoke("claim_check_in_cmd") : fallbackBridge.claimCheckIn(),

  claimSeasonTier: (level: number): Promise<ActionResponse> =>
    isTauriRuntime()
      ? invoke("claim_season_tier_cmd", { level })
      : fallbackBridge.claimSeasonTier(level),

  upsertCampaign: (payload: UpsertCampaignPayload): Promise<AppState> =>
    isTauriRuntime()
      ? invoke("upsert_campaign_cmd", { payload })
      : fallbackBridge.upsertCampaign(payload),

  deleteCampaign: (campaignId: string): Promise<AppState> =>
    isTauriRuntime()
      ? invoke("delete_campaign_cmd", { campaignId })
      : fallbackBridge.deleteCampaign(campaignId),

  claimCampaignBonus: (campaignId: string): Promise<ActionResponse> =>
    isTauriRuntime()
      ? invoke("claim_campaign_bonus_cmd", { campaignId })
      : fallbackBridge.claimCampaignBonus(campaignId),

  upsertIrlReward: (payload: UpsertIrlRewardPayload): Promise<AppState> =>
    isTauriRuntime()
      ? invoke("upsert_irl_reward_cmd", { payload })
      : fallbackBridge.upsertIrlReward(payload),

  deleteIrlReward: (rewardId: string): Promise<AppState> =>
    isTauriRuntime()
      ? invoke("delete_irl_reward_cmd", { rewardId })
      : fallbackBridge.deleteIrlReward(rewardId),

  redeemIrlReward: (rewardId: string): Promise<AppState> =>
    isTauriRuntime()
      ? invoke("redeem_irl_reward_cmd", { rewardId })
      : fallbackBridge.redeemIrlReward(rewardId),

  convertShardsToTickets: (count: number): Promise<AppState> =>
    isTauriRuntime()
      ? invoke("convert_shards_to_tickets_cmd", { count })
      : fallbackBridge.convertShardsToTickets(count),

  performWarp: (count: number): Promise<WarpPullResponse> =>
    isTauriRuntime()
      ? invoke("perform_warp_cmd", { count })
      : fallbackBridge.performWarp(count),

  equipCosmetic: (itemId: string): Promise<AppState> =>
    isTauriRuntime()
      ? invoke("equip_cosmetic_cmd", { itemId })
      : fallbackBridge.equipCosmetic(itemId),

  buyDustItem: (sku: string): Promise<ActionResponse> =>
    isTauriRuntime()
      ? invoke("buy_dust_item_cmd", { sku })
      : fallbackBridge.buyDustItem(sku),

  completeFocusSession: (questId: string | null, minutes: number): Promise<ActionResponse> =>
    isTauriRuntime()
      ? invoke("complete_focus_session_cmd", { questId, minutes })
      : fallbackBridge.completeFocusSession(questId, minutes),

  updateSettings: (settings: AppSettings, commanderName: string | null): Promise<AppState> =>
    isTauriRuntime()
      ? invoke("update_settings_cmd", { settings, commanderName })
      : fallbackBridge.updateSettings(settings, commanderName),

  exportStateJson: (): Promise<string> =>
    isTauriRuntime() ? invoke("export_state_json") : fallbackBridge.exportStateJson(),

  importStateJson: (json: string): Promise<AppState> =>
    isTauriRuntime() ? invoke("import_state_json", { json }) : fallbackBridge.importStateJson(json),
};

export const capsuleApi = {
  getStatus: (): Promise<CapsuleStatus> =>
    isTauriRuntime()
      ? invoke("plugin:capsule|get_capsule_status")
      : fallbackBridge.getCapsuleStatus(),

  requestPermissions: (): Promise<CapsuleStatus> =>
    isTauriRuntime()
      ? invoke("plugin:capsule|request_capsule_permissions")
      : fallbackBridge.getCapsuleStatus(),

  openLiveUpdateSettings: (): Promise<void> =>
    isTauriRuntime() ? invoke("plugin:capsule|open_live_update_settings") : Promise.resolve(),

  startFocusCapsule: (args: {
    questId: string;
    title: string;
    subtitle: string;
    totalSeconds: number;
    remainingSeconds: number;
    completedSteps: number;
    totalSteps: number;
  }): Promise<void> =>
    isTauriRuntime() ? invoke("plugin:capsule|start_focus_capsule", { args }) : Promise.resolve(),

  pauseFocusCapsule: (): Promise<void> =>
    isTauriRuntime() ? invoke("plugin:capsule|pause_focus_capsule") : Promise.resolve(),

  resumeFocusCapsule: (): Promise<void> =>
    isTauriRuntime() ? invoke("plugin:capsule|resume_focus_capsule") : Promise.resolve(),

  stopFocusCapsule: (): Promise<void> =>
    isTauriRuntime() ? invoke("plugin:capsule|stop_focus_capsule") : Promise.resolve(),

  updateDailyActivityCapsule: (args: {
    points: number;
    maxPoints: number;
    nextChestPoints: number | null;
    resetText: string;
    streakDays: number;
  }): Promise<void> =>
    isTauriRuntime()
      ? invoke("plugin:capsule|update_daily_activity_capsule", { args })
      : Promise.resolve(),

  clearDailyActivityCapsule: (): Promise<void> =>
    isTauriRuntime() ? invoke("plugin:capsule|clear_daily_activity_capsule") : Promise.resolve(),

  onCapsuleAction: async (
    handler: (event: CapsuleActionEvent) => void
  ): Promise<UnlistenFn> => {
    if (!isTauriRuntime()) return () => {};
    return listen<CapsuleActionEvent>("capsule-action", (event) => {
      handler(event.payload);
    });
  },
};
