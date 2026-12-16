import { useCallback, useMemo, useState } from "react";
import { AiAssistSheet, AiRequest } from "./components/AiAssistSheet";
import { CampaignEditor, RewardEditor } from "./components/Editors";
import { FocusBar, FocusOverlay } from "./components/Focus";
import { MissionEditor } from "./components/MissionEditor";
import { BootRecovery } from "./components/BootRecovery";
import { OnboardingFlow } from "./components/OnboardingFlow";
import { OverlayHost, WarpReveal } from "./components/Overlays";
import { TabBar } from "./components/TabBar";
import { TopBar } from "./components/TopBar";
import { actions, cycleDay } from "./engine";
import { useFocusSession } from "./hooks/useFocusSession";
import { useGame } from "./hooks/useGame";
import { capsuleApi } from "./lib/bridge";
import { Campaign, IrlReward, Quest, QuestKind, TabId, UpsertQuestPayload, WarpResultItem } from "./types/quests";
import { HowItWorks, ProfileView } from "./views/ProfileView";
import { ShopView } from "./views/ShopView";
import { StoryView } from "./views/StoryView";
import { TodayView } from "./views/TodayView";
import { ViewCtx } from "./views/shared";
import { WeekView } from "./views/WeekView";

type MissionDefaults = { kind: QuestKind; campaignId: string | null; dueDate: string | null };

export default function App() {
  const game = useGame();
  const [tab, setTab] = useState<TabId>("today");
  const [mission, setMission] = useState<{ quest: Quest | null; defaults: MissionDefaults } | null>(null);
  const [campaign, setCampaign] = useState<{ c: Campaign | null } | null>(null);
  const [reward, setReward] = useState<{ r: IrlReward | null } | null>(null);
  const [ai, setAi] = useState<AiRequest | null>(null);
  const [help, setHelp] = useState(false);
  const [warp, setWarp] = useState<WarpResultItem[] | null>(null);

  const { state, act } = game;

  const focus = useFocusSession({
    focusCapsuleEnabled: state?.settings.focusCapsuleEnabled ?? true,
    onFocusComplete: async (questId, minutes) => {
      act((s, n) => actions.completeFocusSession(s, n, questId, minutes), { present: "reward" });
    },
  });

  const today = state ? cycleDay(game.now, state.settings.dailyResetHour) : "";

  const openMission = useCallback(
    (quest: Quest | null, d: Partial<MissionDefaults> = {}) =>
      setMission({ quest, defaults: { kind: d.kind ?? "side", campaignId: d.campaignId ?? null, dueDate: d.dueDate === undefined ? today : d.dueDate } }),
    [today]
  );

  const missionHandlers = useMemo(
    () => ({
      onComplete: (id: string) => act((s, n) => actions.completeMission(s, n, id)),
      onStep: (id: string, delta: number) => act((s, n) => actions.stepMission(s, n, id, delta)),
      onToggleObjective: (q: string, sub: string) => act((s, n) => actions.toggleObjective(s, n, q, sub)),
      onFocus: (q: Quest) => void focus.startFocus(q),
      onEdit: (q: Quest) => openMission(q),
    }),
    [act, focus.startFocus, openMission]
  );

  const badges = useMemo(() => {
    if (!state || !game.progress) return {};
    const pct = game.progress.percent;
    const p = state.profile;
    return {
      today: state.dailyChests.filter((c) => !c.claimed && pct >= c.threshold && !game.progress!.restDay).length,
      week:
        state.weeklyChests.filter((c) => !c.claimed && state.weeklyActivityPoints >= c.threshold).length +
        Array.from({ length: p.seasonLevel }, (_, i) => i + 1).filter((l) => !p.claimedSeasonLevels.includes(l)).length,
      story: state.campaigns.filter((c) => {
        const ms = state.quests.filter((q) => q.campaignId === c.id);
        return !c.arcBonusClaimed && ms.length > 0 && ms.every((q) => q.claimedAt);
      }).length,
      profile: p.lastCheckInCycle !== today ? 1 : 0,
    } satisfies Partial<Record<TabId, number>>;
  }, [state, game.progress, today]);

  if (game.loading) return <div className="loading">QUESTS</div>;

  if (game.bootError) {
    return <BootRecovery error={game.bootError.message} raw={game.bootError.raw} onStartOver={game.startOver} />;
  }

  if (game.needsOnboarding || !state) {
    return (
      <OnboardingFlow
        notificationsSupported={!!game.capsuleStatus?.supported}
        onRequestNotifications={async () => game.setCapsuleStatus(await capsuleApi.requestPermissions())}
        onFinish={game.finishOnboarding}
      />
    );
  }

  const ctx: ViewCtx = {
    game,
    today,
    openMission,
    openCampaign: (c) => setCampaign({ c }),
    openReward: (r) => setReward({ r }),
    openAi: setAi,
    openHelp: () => setHelp(true),
    startFocus: (q, m) => void focus.startFocus(q, m),
    missionHandlers,
  };

  const focusQuest = focus.session?.questId ? state.quests.find((q) => q.id === focus.session?.questId) ?? null : null;

  return (
    <div className="app">
      <TopBar profile={state.profile} onOpenShop={() => setTab("shop")} />

      <main className="main" key={tab}>
        {tab === "today" && <TodayView {...ctx} />}
        {tab === "week" && <WeekView {...ctx} />}
        {tab === "story" && <StoryView {...ctx} />}
        {tab === "shop" && <ShopView {...ctx} onWarp={setWarp} />}
        {tab === "profile" && <ProfileView {...ctx} />}
      </main>

      {focus.session && !focus.overlayOpen && (
        <FocusBar session={focus.session} onExpand={() => focus.setOverlayOpen(true)} onTogglePause={() => void focus.togglePause()} />
      )}

      {game.toast && !focus.session && (
        <div className="toast" role="status">
          <span>{game.toast}</span>
        </div>
      )}
      {game.undo && !game.toast && !focus.session && game.overlays.length === 0 && (
        <div className="toast" role="status">
          <span>Passed · {game.undo.label}</span>
          <button type="button" onClick={game.undoLast}>
            Undo
          </button>
        </div>
      )}

      <TabBar active={tab} onSelect={setTab} badges={badges} />

      <FocusOverlay
        session={focus.session}
        open={focus.overlayOpen}
        quest={focusQuest}
        onMinimize={() => focus.setOverlayOpen(false)}
        onTogglePause={() => void focus.togglePause()}
        onComplete={() => void focus.completeNow()}
        onStop={() => void focus.stopFocus()}
        onToggleObjective={(q, sub) => act((s, n) => actions.toggleObjective(s, n, q, sub))}
      />

      <MissionEditor
        open={!!mission}
        initial={mission?.quest ?? null}
        defaults={mission?.defaults ?? { kind: "side", campaignId: null, dueDate: today }}
        campaigns={state.campaigns}
        today={today}
        onClose={() => setMission(null)}
        onSave={(p: UpsertQuestPayload) => !!act((s, n) => actions.upsertQuest(s, n, p), { toast: p.id ? "Mission updated" : "Mission added" })}
        onDelete={(id) => act((s, n) => actions.deleteQuest(s, n, id), { toast: "Mission deleted" })}
        onBreakdown={(title, notes, apply) => setAi({ mode: "breakdown", title, notes, apply })}
      />

      <CampaignEditor
        open={!!campaign}
        initial={campaign?.c ?? null}
        onClose={() => setCampaign(null)}
        onSave={(p) => !!act((s, n) => actions.upsertCampaign(s, n, p))}
        onDelete={(id) => act((s, n) => actions.deleteCampaign(s, n, id), { toast: "Story deleted" })}
      />

      <RewardEditor
        open={!!reward}
        initial={reward?.r ?? null}
        onClose={() => setReward(null)}
        onSave={(p) => !!act((s, n) => actions.upsertIrlReward(s, n, p))}
        onDelete={(id) => act((s, n) => actions.deleteIrlReward(s, n, id))}
      />

      <AiAssistSheet
        request={ai}
        state={state}
        now={game.now}
        today={today}
        onClose={() => setAi(null)}
        onImport={(ms) => {
          act((s, n) => ms.reduce((acc, m) => actions.upsertQuest(acc.state, n, m), { state: s, rewards: null, events: [] } as ReturnType<typeof actions.upsertQuest>), {
            toast: `${ms.length} mission${ms.length === 1 ? "" : "s"} added`,
          });
        }}
      />

      <HowItWorks open={help} onClose={() => setHelp(false)} />
      <WarpReveal results={warp} onClose={() => setWarp(null)} />
      <OverlayHost overlay={game.overlays[0]} onDismiss={game.dismissOverlay} />
    </div>
  );
}
