import { Gem, Shield, Star, Ticket, Trophy } from "lucide-react";
import { RewardBundle } from "../types/quests";

interface RewardBurstModalProps {
  rewards: RewardBundle | null;
  onClose: () => void;
}

export function RewardBurstModal({ rewards, onClose }: RewardBurstModalProps) {
  if (!rewards) return null;

  return (
    <div className="modal-backdrop center" onClick={onClose}>
      <div
        className="modal-sheet hud-card glow"
        onClick={(e) => e.stopPropagation()}
        style={{ textAlign: "center", padding: 20 }}
      >
        <div
          style={{
            margin: "0 auto",
            width: 50,
            height: 50,
            borderRadius: 14,
            display: "grid",
            placeItems: "center",
            background: "var(--accent-gold-soft)",
            border: "1px solid var(--border-hud-strong)",
            color: "var(--accent-gold)",
          }}
        >
          <Trophy size={24} />
        </div>

        <div>
          <div
            style={{
              fontSize: 11,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--accent-primary)",
              fontWeight: 700,
            }}
          >
            Rewards Claimed
          </div>
          <h2 style={{ margin: "4px 0 0", fontSize: 19 }}>{rewards.title}</h2>
        </div>

        {rewards.levelsGained > 0 && (
          <div
            className="hud-card"
            style={{
              padding: "8px 12px",
              background: "var(--accent-primary-soft)",
              borderColor: "var(--accent-primary)",
              fontSize: 13,
              fontWeight: 700,
              color: "var(--accent-primary)",
            }}
          >
            Level Up! (+{rewards.levelsGained} Lv)
          </div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, 1fr)",
            gap: 8,
            marginTop: 4,
          }}
        >
          {rewards.shards > 0 && (
            <div className="hud-card" style={{ padding: 10 }}>
              <div className="tabular" style={{ fontSize: 18, fontWeight: 800, color: "var(--accent-gold)" }}>
                +{rewards.shards}
              </div>
              <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>
                <Gem size={11} style={{ verticalAlign: "middle", marginRight: 4 }} />
                Gems
              </div>
            </div>
          )}

          {rewards.xp > 0 && (
            <div className="hud-card" style={{ padding: 10 }}>
              <div
                className="tabular"
                style={{ fontSize: 18, fontWeight: 800, color: "var(--accent-primary)" }}
              >
                +{rewards.xp}
              </div>
              <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>
                <Star size={11} style={{ verticalAlign: "middle", marginRight: 4 }} />
                Planner XP
              </div>
            </div>
          )}

          {rewards.tickets > 0 && (
            <div className="hud-card" style={{ padding: 10 }}>
              <div className="tabular" style={{ fontSize: 18, fontWeight: 800, color: "var(--accent-secondary)" }}>
                +{rewards.tickets}
              </div>
              <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>
                <Ticket size={11} style={{ verticalAlign: "middle", marginRight: 4 }} />
                Draw Tickets
              </div>
            </div>
          )}

          {rewards.shields > 0 && (
            <div className="hud-card" style={{ padding: 10 }}>
              <div className="tabular" style={{ fontSize: 18, fontWeight: 800, color: "var(--success)" }}>
                +{rewards.shields}
              </div>
              <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>
                <Shield size={11} style={{ verticalAlign: "middle", marginRight: 4 }} />
                Streak Shield
              </div>
            </div>
          )}

          {rewards.dust > 0 && (
            <div className="hud-card" style={{ padding: 10 }}>
              <div className="tabular" style={{ fontSize: 18, fontWeight: 800, color: "var(--rarity-4)" }}>
                +{rewards.dust}
              </div>
              <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>
                Tokens
              </div>
            </div>
          )}
        </div>

        {rewards.claimedLabels.length > 0 && (
          <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.45 }}>
            {rewards.claimedLabels.slice(0, 5).join(" • ")}
            {rewards.claimedLabels.length > 5 && ` +${rewards.claimedLabels.length - 5} more`}
          </div>
        )}

        <button type="button" className="btn btn-primary" onClick={onClose} style={{ width: "100%" }}>
          Done
        </button>
      </div>
    </div>
  );
}
