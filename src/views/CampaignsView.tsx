import { useState } from "react";
import { ArrowLeft, Edit3, FolderKanban, FolderPlus, Gem, Plus, Trophy } from "lucide-react";
import { QuestCard } from "../components/QuestCard";
import { AppState, Campaign, Quest, Realm } from "../types/quests";

interface CampaignsViewProps {
  state: AppState;
  onToggleStep: (id: string, delta: number) => void;
  onToggleSub: (questId: string, subId: string) => void;
  onClaimQuest: (id: string) => void;
  onClaimCampaignBonus: (campaignId: string) => void;
  onStartFocus: (quest: Quest) => void;
  onNewCampaign: () => void;
  onEditCampaign: (c: Campaign) => void;
  onNewQuestForCampaign: (campaignId: string | null) => void;
  onEditQuest: (q: Quest) => void;
}

const REALMS: { id: "all" | Realm; label: string }[] = [
  { id: "all", label: "All" },
  { id: "course", label: "Courses" },
  { id: "project", label: "Projects" },
  { id: "career", label: "Career" },
  { id: "health", label: "Health" },
  { id: "personal", label: "Personal" },
];

export function CampaignsView({
  state,
  onToggleStep,
  onToggleSub,
  onClaimQuest,
  onClaimCampaignBonus,
  onStartFocus,
  onNewCampaign,
  onEditCampaign,
  onNewQuestForCampaign,
  onEditQuest,
}: CampaignsViewProps) {
  const [realmFilter, setRealmFilter] = useState<"all" | Realm>("all");
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);

  const selectedCampaign = state.campaigns.find((c) => c.id === selectedCampaignId) ?? null;

  if (selectedCampaign) {
    const arcQuests = state.quests.filter((q) => q.campaignId === selectedCampaign.id);
    const doneCount = arcQuests.filter((q) => q.completedAt !== null).length;
    const pct = arcQuests.length > 0 ? Math.round((doneCount / arcQuests.length) * 100) : 0;
    const bonusReady =
      arcQuests.length > 0 && doneCount === arcQuests.length && !selectedCampaign.arcBonusClaimed;

    return (
      <>
        <div className="section-header">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setSelectedCampaignId(null)}
          >
            <ArrowLeft size={14} /> All Projects
          </button>
          <div style={{ display: "flex", gap: 6 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onEditCampaign(selectedCampaign)}
            >
              <Edit3 size={13} /> Edit
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => onNewQuestForCampaign(selectedCampaign.id)}
            >
              <Plus size={14} /> Add Task
            </button>
          </div>
        </div>

        <section
          className="hud-card glow"
          style={{ borderLeft: `4px solid ${selectedCampaign.accentColor}` }}
        >
          <span className="tag-chip">{selectedCampaign.realm}</span>
          <h2 style={{ margin: "6px 0 2px", fontSize: 18 }}>{selectedCampaign.title}</h2>
          <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
            {selectedCampaign.subtitle}
          </div>

          <div style={{ marginTop: 12 }}>
            <div className="section-header" style={{ fontSize: 12, marginBottom: 5 }}>
              <span>Completion</span>
              <span className="tabular">
                {doneCount}/{arcQuests.length} ({pct}%)
              </span>
            </div>
            <div className="activity-bar-bg">
              <div className="activity-bar-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div style={{ marginTop: 12 }}>
            <button
              type="button"
              className={`btn btn-sm ${bonusReady ? "btn-primary" : ""}`}
              style={{ width: "100%" }}
              disabled={!bonusReady}
              onClick={() => onClaimCampaignBonus(selectedCampaign.id)}
            >
              <Trophy size={14} />
              {selectedCampaign.arcBonusClaimed
                ? "Completion Bonus Claimed"
                : `Completion Bonus: +${selectedCampaign.arcBonusShards} Gems & 1 Ticket`}
            </button>
          </div>
        </section>

        {arcQuests.length === 0 ? (
          <div className="hud-card" style={{ textAlign: "center", color: "var(--text-secondary)" }}>
            No tasks in this project yet. Tap <strong>Add Task</strong> to add modules or milestones.
          </div>
        ) : (
          arcQuests.map((q) => (
            <QuestCard
              key={q.id}
              quest={q}
              onToggleStep={onToggleStep}
              onToggleSub={onToggleSub}
              onClaim={onClaimQuest}
              onStartFocus={onStartFocus}
              onEdit={onEditQuest}
            />
          ))
        )}
      </>
    );
  }

  const visibleCampaigns = state.campaigns.filter(
    (c) => realmFilter === "all" || c.realm === realmFilter
  );
  const standaloneQuests = state.quests.filter(
    (q) =>
      (q.kind === "story" || q.kind === "side") &&
      !q.campaignId &&
      (realmFilter === "all" || q.realm === realmFilter)
  );

  return (
    <>
      <div className="section-header">
        <h2 className="section-title">
          <FolderKanban size={14} /> Courses & Projects
        </h2>
        <div style={{ display: "flex", gap: 6 }}>
          <button type="button" className="btn btn-sm" onClick={onNewCampaign}>
            <FolderPlus size={14} /> New Project
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => onNewQuestForCampaign(null)}
          >
            <Plus size={14} /> Add Task
          </button>
        </div>
      </div>

      <div className="chip-row">
        {REALMS.map((r) => (
          <button
            key={r.id}
            type="button"
            className={`filter-chip ${realmFilter === r.id ? "active" : ""}`}
            onClick={() => setRealmFilter(r.id)}
          >
            {r.label}
          </button>
        ))}
      </div>

      {visibleCampaigns.map((camp) => {
        const quests = state.quests.filter((q) => q.campaignId === camp.id);
        const completed = quests.filter((q) => q.completedAt !== null).length;
        const pct = quests.length > 0 ? Math.round((completed / quests.length) * 100) : 0;

        return (
          <button
            key={camp.id}
            type="button"
            className="hud-card"
            onClick={() => setSelectedCampaignId(camp.id)}
            style={{
              textAlign: "left",
              cursor: "pointer",
              borderLeft: `4px solid ${camp.accentColor}`,
              color: "inherit",
            }}
          >
            <div className="section-header">
              <span className="tag-chip">{camp.realm}</span>
              <span className="tag-chip gold tabular">
                <Gem size={10} style={{ marginRight: 3, verticalAlign: "middle" }} />+{camp.arcBonusShards} Bonus
              </span>
            </div>
            <h3 style={{ margin: "6px 0 2px", fontSize: 16 }}>{camp.title}</h3>
            <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{camp.subtitle}</div>
            <div style={{ marginTop: 10 }}>
              <div className="section-header" style={{ fontSize: 11, color: "var(--text-secondary)", marginBottom: 4 }}>
                <span>
                  {completed}/{quests.length} Tasks Completed
                </span>
                <span className="tabular">{pct}%</span>
              </div>
              <div className="activity-bar-bg" style={{ height: 7 }}>
                <div className="activity-bar-fill" style={{ width: `${pct}%` }} />
              </div>
            </div>
          </button>
        );
      })}

      {standaloneQuests.length > 0 && (
        <>
          <h3 className="section-title" style={{ marginTop: 4 }}>
            One-Off Tasks
          </h3>
          {standaloneQuests.map((q) => (
            <QuestCard
              key={q.id}
              quest={q}
              onToggleStep={onToggleStep}
              onToggleSub={onToggleSub}
              onClaim={onClaimQuest}
              onStartFocus={onStartFocus}
              onEdit={onEditQuest}
            />
          ))}
        </>
      )}
    </>
  );
}
