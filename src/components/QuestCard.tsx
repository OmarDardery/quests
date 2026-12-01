import { Check, CheckCircle2, Edit3, Gem, Gift, Play, Star } from "lucide-react";
import { Quest } from "../types/quests";

interface QuestCardProps {
  quest: Quest;
  onToggleStep: (questId: string, delta: number) => void;
  onToggleSub: (questId: string, subId: string) => void;
  onClaim: (questId: string) => void;
  onStartFocus: (quest: Quest) => void;
  onEdit: (quest: Quest) => void;
}

export function QuestCard({
  quest,
  onToggleStep,
  onToggleSub,
  onClaim,
  onStartFocus,
  onEdit,
}: QuestCardProps) {
  const isCompleted = quest.completedAt !== null;
  const isClaimed = quest.claimedAt !== null;

  return (
    <article
      className={`quest-card rarity-${quest.rarity} ${isClaimed ? "claimed" : ""}`}
    >
      <div className="quest-top">
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="quest-tags" style={{ marginBottom: 4 }}>
            <span className="tag-chip">{quest.realm}</span>
            <span
              className="tag-chip gold"
              style={{ display: "inline-flex", alignItems: "center", gap: 2 }}
            >
              {quest.rarity}
              <Star size={9} fill="currentColor" />
            </span>
            {quest.activityPoints > 0 && (
              <span className="tag-chip accent tabular">+{quest.activityPoints} pts</span>
            )}
            {quest.dueDate && <span className="tag-chip">Due {quest.dueDate}</span>}
          </div>

          <h4 className="quest-title">{quest.title}</h4>
          {quest.description && <p className="quest-desc">{quest.description}</p>}
        </div>

        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={() => onEdit(quest)}
          aria-label="Edit task"
        >
          <Edit3 size={13} />
        </button>
      </div>

      {quest.subObjectives.length > 0 && (
        <div className="sub-list">
          {quest.subObjectives.map((sub) => (
            <button
              key={sub.id}
              type="button"
              className={`sub-item ${sub.completed ? "done" : ""}`}
              disabled={isClaimed}
              onClick={() => onToggleSub(quest.id, sub.id)}
            >
              <CheckCircle2
                size={15}
                style={{
                  color: sub.completed ? "var(--success)" : "var(--text-muted)",
                  flexShrink: 0,
                }}
              />
              <span style={{ flex: 1 }}>{sub.title}</span>
              {sub.bankedEncounter && (
                <span style={{ fontSize: 10, color: "var(--accent-secondary)", fontWeight: 700 }}>
                  +BP
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      <div className="quest-footer">
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span className="tabular" style={{ fontSize: 12, color: "var(--accent-gold)", fontWeight: 700 }}>
            <Gem size={11} style={{ verticalAlign: "middle", marginRight: 3 }} />
            +{quest.shardReward}
          </span>
          <span className="tabular" style={{ fontSize: 12, color: "var(--accent-primary)", fontWeight: 600 }}>
            +{quest.xpReward} XP
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {!isClaimed && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onStartFocus(quest)}
              title={`Start ${quest.focusMinutes}m Focus Capsule`}
            >
              <Play size={12} /> {quest.focusMinutes}m
            </button>
          )}

          {isClaimed ? (
            <span
              className="tag-chip"
              style={{ color: "var(--success)", background: "rgba(16, 185, 129, 0.14)" }}
            >
              <Check size={11} style={{ verticalAlign: "middle", marginRight: 3 }} />
              Claimed
            </span>
          ) : isCompleted ? (
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => onClaim(quest.id)}
            >
              <Gift size={13} /> Claim
            </button>
          ) : quest.targetCount > 1 ? (
            <div className="stepper">
              <button
                type="button"
                className="stepper-btn"
                onClick={() => onToggleStep(quest.id, -1)}
              >
                -
              </button>
              <span className="tabular" style={{ fontSize: 12, fontWeight: 700, minWidth: 30, textAlign: "center" }}>
                {quest.currentCount}/{quest.targetCount}
              </span>
              <button
                type="button"
                className="stepper-btn"
                onClick={() => onToggleStep(quest.id, 1)}
              >
                +
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-sm btn-cyan"
              onClick={() => onToggleStep(quest.id, 0)}
            >
              <Check size={13} /> Done
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
