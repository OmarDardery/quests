import { useState } from "react";
import { Award, CalendarRange, CheckCheck, Clock, Gift, Lock, Plus } from "lucide-react";
import { QuestCard } from "../components/QuestCard";
import { formatCountdownToReset } from "../hooks/useQuestsStore";
import { AppState, Quest } from "../types/quests";

interface WeekliesViewProps {
  state: AppState;
  onToggleStep: (id: string, delta: number) => void;
  onToggleSub: (questId: string, subId: string) => void;
  onClaimQuest: (id: string) => void;
  onClaimChest: (threshold: number) => void;
  onClaimSeasonTier: (level: number) => void;
  onStartFocus: (quest: Quest) => void;
  onOpenNewQuest: () => void;
  onEditQuest: (quest: Quest) => void;
}

export function WeekliesView({
  state,
  onToggleStep,
  onToggleSub,
  onClaimQuest,
  onClaimChest,
  onClaimSeasonTier,
  onStartFocus,
  onOpenNewQuest,
  onEditQuest,
}: WeekliesViewProps) {
  const [showPass, setShowPass] = useState(false);
  const weeklies = state.quests.filter((q) => q.kind === "weekly");
  const sorted = [...weeklies].sort((a, b) => {
    const score = (q: Quest) => (q.claimedAt ? 2 : q.completedAt ? 0 : 1);
    return score(a) - score(b);
  });

  const pct = Math.min(100, Math.round((state.weeklyActivityPoints / 500) * 100));
  const resetCountdown = formatCountdownToReset(
    state.settings.dailyResetHour,
    true,
    state.settings.weeklyResetWeekday
  );
  const seasonPct = Math.round((state.profile.seasonXp / 200) * 100);

  return (
    <>
      <section className="hud-card glow">
        <div className="section-header">
          <div>
            <h2 className="section-title">Weekly Progress</h2>
            <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginTop: 4 }}>
              <span className="tabular" style={{ fontSize: 24, fontWeight: 800, color: "var(--accent-primary)" }}>
                {state.weeklyActivityPoints}
              </span>
              <span className="tabular" style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                / 500 pts
              </span>
            </div>
          </div>
          <span className="tag-chip tabular" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <Clock size={11} /> {resetCountdown}
          </span>
        </div>

        <div className="activity-track-wrap">
          <div className="activity-bar-bg">
            <div className="activity-bar-fill" style={{ width: `${pct}%` }} />
          </div>

          <div className="chests-grid four">
            {state.weeklyChests.map((chest) => {
              const unlocked = state.weeklyActivityPoints >= chest.threshold;
              const ready = unlocked && !chest.claimed;
              return (
                <button
                  key={chest.threshold}
                  type="button"
                  className={`chest-node ${ready ? "ready" : ""} ${chest.claimed ? "claimed" : ""}`}
                  disabled={!ready}
                  onClick={() => onClaimChest(chest.threshold)}
                >
                  {chest.claimed ? (
                    <CheckCheck size={16} />
                  ) : ready ? (
                    <Gift size={16} />
                  ) : (
                    <Lock size={15} />
                  )}
                  <span className="chest-pts tabular">{chest.threshold}</span>
                  <span style={{ fontSize: 9.5 }} className="tabular">
                    +{chest.shards}
                    {chest.tickets > 0 ? `+${chest.tickets}T` : ""}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="hud-card">
        <div className="section-header">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13.5, fontWeight: 700 }}>
              <Award size={16} style={{ color: "var(--accent-gold)" }} />
              <span>Season Pass</span>
              <span className="rank-pill tabular">Tier {state.profile.seasonLevel}/30</span>
            </div>
            <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 3 }}>
              Levels up from Daily, Weekly & Focus clears ({state.profile.seasonXp}/200 XP)
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={() => setShowPass((v) => !v)}>
            {showPass ? "Hide" : "Rewards"}
          </button>
        </div>

        <div className="activity-bar-bg" style={{ marginTop: 8, height: 6 }}>
          <div className="activity-bar-fill" style={{ width: `${seasonPct}%` }} />
        </div>

        {showPass && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: 6,
              marginTop: 12,
              maxHeight: 220,
              overflowY: "auto",
            }}
          >
            {Array.from({ length: 30 }, (_, i) => i + 1).map((lv) => {
              const unlocked = state.profile.seasonLevel >= lv;
              const claimed = state.profile.claimedSeasonLevels.includes(lv);
              const ready = unlocked && !claimed;
              return (
                <button
                  key={lv}
                  type="button"
                  className={`chest-node ${ready ? "ready" : ""} ${claimed ? "claimed" : ""}`}
                  disabled={!ready}
                  onClick={() => onClaimSeasonTier(lv)}
                  style={{ padding: "8px 6px" }}
                >
                  <span className="tabular" style={{ fontSize: 11, fontWeight: 700 }}>
                    Lv.{lv}
                  </span>
                  <span style={{ fontSize: 10 }}>
                    {lv % 5 === 0 ? "1 Ticket" : lv % 10 === 0 ? "Shield" : `+${25 + lv * 3}`}
                  </span>
                  <span style={{ fontSize: 9.5, opacity: 0.85 }}>
                    {claimed ? "Claimed" : ready ? "Claim" : "Locked"}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <div className="section-header">
        <h3 className="section-title">
          <CalendarRange size={13} /> Weekly Goals ({weeklies.length})
        </h3>
        <button type="button" className="btn btn-sm btn-primary" onClick={onOpenNewQuest}>
          <Plus size={14} /> Add Weekly
        </button>
      </div>

      {sorted.map((q) => (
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
  );
}
