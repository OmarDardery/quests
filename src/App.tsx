import { useMemo, useState } from "react";
import { BottomNav } from "./components/BottomNav";
import { CampaignEditorModal } from "./components/CampaignEditorModal";
import { CommanderHeader } from "./components/CommanderHeader";
import { FocusMiniBar } from "./components/FocusMiniBar";
import { FocusOverlay } from "./components/FocusOverlay";
import { IrlRewardModal } from "./components/IrlRewardModal";
import { QuestEditorModal } from "./components/QuestEditorModal";
import { RewardBurstModal } from "./components/RewardBurstModal";
import { WarpRevealOverlay } from "./components/WarpRevealOverlay";
import { useFocusSession } from "./hooks/useFocusSession";
import { useQuestsStore } from "./hooks/useQuestsStore";
import { capsuleApi } from "./lib/bridge";
import { Campaign, IrlReward, Quest, QuestKind, TabId, WarpResultItem } from "./types/quests";
import { CampaignsView } from "./views/CampaignsView";
import { CommanderView } from "./views/CommanderView";
import { DailiesView } from "./views/DailiesView";
import { WarpShopView } from "./views/WarpShopView";
import { WeekliesView } from "./views/WeekliesView";

export function App() {
  const store = useQuestsStore();
  const [activeTab, setActiveTab] = useState<TabId>("dailies");

  const [questModalOpen, setQuestModalOpen] = useState(false);
  const [editingQuest, setEditingQuest] = useState<Quest | null>(null);
  const [questDefaultKind, setQuestDefaultKind] = useState<QuestKind>("daily");
  const [questDefaultCampaignId, setQuestDefaultCampaignId] = useState<string | null>(null);

  const [campaignModalOpen, setCampaignModalOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);

  const [irlModalOpen, setIrlModalOpen] = useState(false);
  const [editingIrl, setEditingIrl] = useState<IrlReward | null>(null);

  const [warpResults, setWarpResults] = useState<WarpResultItem[] | null>(null);

  const focus = useFocusSession({
    focusCapsuleEnabled: store.state?.settings.focusCapsuleEnabled ?? true,
    onFocusComplete: store.completeFocusSession,
  });

  const badges = useMemo(() => {
    const s = store.state;
    if (!s) return {};

    const dailyReady =
      s.quests.filter((q) => q.kind === "daily" && q.completedAt && !q.claimedAt).length +
      s.dailyChests.filter((c) => !c.claimed && s.dailyActivityPoints >= c.threshold).length;

    const weeklyReady =
      s.quests.filter((q) => q.kind === "weekly" && q.completedAt && !q.claimedAt).length +
      s.weeklyChests.filter((c) => !c.claimed && s.weeklyActivityPoints >= c.threshold).length +
      Array.from({ length: s.profile.seasonLevel }, (_, i) => i + 1).filter(
        (lv) => !s.profile.claimedSeasonLevels.includes(lv)
      ).length;

    const campaignReady = s.quests.filter(
      (q) => (q.kind === "story" || q.kind === "side") && q.completedAt && !q.claimedAt
    ).length;

    const checkInReady = s.profile.lastCheckInCycle !== s.lastDailyCycle ? 1 : 0;

    return {
      dailies: dailyReady,
      weeklies: weeklyReady,
      campaigns: campaignReady,
      commander: checkInReady,
    };
  }, [store.state]);

  if (store.loading || !store.state) {
    return (
      <div className="app-frame" style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 13, letterSpacing: "0.08em", color: "var(--accent-primary)", fontWeight: 700 }}>
            LOADING PLANNER...
          </div>
        </div>
      </div>
    );
  }

  const { state } = store;
  const activeFocusQuest =
    focus.session?.questId ? state.quests.find((q) => q.id === focus.session?.questId) ?? null : null;

  const openNewQuest = (kind: QuestKind, campaignId: string | null = null) => {
    setEditingQuest(null);
    setQuestDefaultKind(kind);
    setQuestDefaultCampaignId(campaignId);
    setQuestModalOpen(true);
  };

  return (
    <div className="app-frame">
      <CommanderHeader profile={state.profile} onOpenWarp={() => setActiveTab("warp")} />

      <main className="main-scroll">
        {activeTab === "dailies" && (
          <DailiesView
            state={state}
            onToggleStep={(id, delta) => void store.toggleQuestStep(id, delta)}
            onToggleSub={(qId, sId) => void store.toggleSubObjective(qId, sId)}
            onClaimQuest={(id) => void store.claimQuest(id)}
            onClaimChest={(threshold) => void store.claimChest(false, threshold)}
            onClaimAll={() => void store.claimAll()}
            onRedeemEncounter={() => void store.redeemEncounterPoint()}
            onToggleDailyCapsule={() =>
              void store.updateSettings(
                { ...state.settings, dailyCapsuleEnabled: !state.settings.dailyCapsuleEnabled },
                null
              )
            }
            onStartFocus={(q) => void focus.startFocus(q)}
            onOpenNewQuest={() => openNewQuest("daily")}
            onEditQuest={(q) => {
              setEditingQuest(q);
              setQuestModalOpen(true);
            }}
          />
        )}

        {activeTab === "weeklies" && (
          <WeekliesView
            state={state}
            onToggleStep={(id, delta) => void store.toggleQuestStep(id, delta)}
            onToggleSub={(qId, sId) => void store.toggleSubObjective(qId, sId)}
            onClaimQuest={(id) => void store.claimQuest(id)}
            onClaimChest={(threshold) => void store.claimChest(true, threshold)}
            onClaimSeasonTier={(lv) => void store.claimSeasonTier(lv)}
            onStartFocus={(q) => void focus.startFocus(q)}
            onOpenNewQuest={() => openNewQuest("weekly")}
            onEditQuest={(q) => {
              setEditingQuest(q);
              setQuestModalOpen(true);
            }}
          />
        )}

        {activeTab === "campaigns" && (
          <CampaignsView
            state={state}
            onToggleStep={(id, delta) => void store.toggleQuestStep(id, delta)}
            onToggleSub={(qId, sId) => void store.toggleSubObjective(qId, sId)}
            onClaimQuest={(id) => void store.claimQuest(id)}
            onClaimCampaignBonus={(cId) => void store.claimCampaignBonus(cId)}
            onStartFocus={(q) => void focus.startFocus(q)}
            onNewCampaign={() => {
              setEditingCampaign(null);
              setCampaignModalOpen(true);
            }}
            onEditCampaign={(c) => {
              setEditingCampaign(c);
              setCampaignModalOpen(true);
            }}
            onNewQuestForCampaign={(cId) => openNewQuest(cId ? "story" : "side", cId)}
            onEditQuest={(q) => {
              setEditingQuest(q);
              setQuestModalOpen(true);
            }}
          />
        )}

        {activeTab === "warp" && (
          <WarpShopView
            state={state}
            catalog={store.catalog}
            onRedeemIrl={(id) => void store.redeemIrlReward(id)}
            onNewIrlReward={() => {
              setEditingIrl(null);
              setIrlModalOpen(true);
            }}
            onEditIrlReward={(r) => {
              setEditingIrl(r);
              setIrlModalOpen(true);
            }}
            onConvertShards={(count) => void store.convertShardsToTickets(count)}
            onWarp={async (count) => {
              const res = await store.performWarp(count);
              if (res) {
                setWarpResults(res.results);
                return res.results;
              }
              return null;
            }}
            onEquipCosmetic={(id) => void store.equipCosmetic(id)}
            onBuyDustItem={(sku) => void store.buyDustItem(sku)}
          />
        )}

        {activeTab === "commander" && (
          <CommanderView
            state={state}
            capsuleStatus={store.capsuleStatus}
            onClaimCheckIn={() => void store.claimCheckIn()}
            onRequestCapsulePermissions={() => void store.requestCapsulePermissions()}
            onOpenLiveUpdateSettings={() => void capsuleApi.openLiveUpdateSettings()}
            onTestFocusCapsule={() => void focus.startFocus(null, 5)}
            onSaveSettings={(settings, name) => void store.updateSettings(settings, name)}
            onExportJson={store.exportStateJson}
            onImportJson={store.importStateJson}
          />
        )}
      </main>

      {focus.session && !focus.overlayOpen && (
        <FocusMiniBar
          session={focus.session}
          onExpand={() => focus.setOverlayOpen(true)}
          onTogglePause={() => void focus.togglePause()}
          onStop={() => void focus.stopFocus()}
        />
      )}

      <BottomNav activeTab={activeTab} onSelect={setActiveTab} badges={badges} />

      <FocusOverlay
        session={focus.session}
        open={focus.overlayOpen}
        quest={activeFocusQuest}
        capsuleEnabled={state.settings.focusCapsuleEnabled}
        onMinimize={() => focus.setOverlayOpen(false)}
        onTogglePause={() => void focus.togglePause()}
        onComplete={() => void focus.completeNow()}
        onStop={() => void focus.stopFocus()}
        onToggleSubObjective={(qId, sId) => void store.toggleSubObjective(qId, sId)}
      />

      <QuestEditorModal
        open={questModalOpen}
        initialQuest={editingQuest}
        defaultKind={questDefaultKind}
        defaultCampaignId={questDefaultCampaignId}
        campaigns={state.campaigns}
        onClose={() => setQuestModalOpen(false)}
        onSave={store.upsertQuest}
        onDelete={store.deleteQuest}
      />

      <CampaignEditorModal
        open={campaignModalOpen}
        initialCampaign={editingCampaign}
        onClose={() => setCampaignModalOpen(false)}
        onSave={store.upsertCampaign}
        onDelete={store.deleteCampaign}
      />

      <IrlRewardModal
        open={irlModalOpen}
        initialReward={editingIrl}
        onClose={() => setIrlModalOpen(false)}
        onSave={store.upsertIrlReward}
        onDelete={store.deleteIrlReward}
      />

      <RewardBurstModal rewards={store.rewardBurst} onClose={() => store.setRewardBurst(null)} />

      <WarpRevealOverlay results={warpResults} onClose={() => setWarpResults(null)} />

      {store.toast && <div className="toast-banner">{store.toast}</div>}
    </div>
  );
}

export default App;
