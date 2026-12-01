import { BatteryCharging, CheckCheck, Clock, Gift, Lock, Plus, Radio, Sparkles } from "lucide-react";
import { QuestCard } from "../components/QuestCard";
import { formatCountdownToReset } from "../hooks/useQuestsStore";
import { AppState, Quest } from "../types/quests";

interface DailiesViewProps {
  state: AppState;
  onToggleStep: (id: string, delta: number) => void;
  onToggleSub: (questId: string, subId: string) => void;
  onClaimQuest: (id: string) => void;
  onClaimChest: (threshold: number) => void;
  onClaimAll: () => void;
  onRedeemEncounter: () => void;
  onToggleDailyCapsule: () => void;
  onStartFocus: (quest: Quest) => void;
  onOpenNewQuest: () => void;
  onEditQuest: (quest: Quest) => void;
}

const WEEK_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function buildWeekDays(historyDates: Set<string>) {
  const now = new Date();
  const jsDay = (now.getDay() + 6) % 7; // 0 = Monday .. 6 = Sunday
  const monday = new Date(now);
  monday.setDate(now.getDate() - jsDay);

  return Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    const iso = d.toISOString().slice(0, 10);
    return {
      label: WEEK_LABELS[idx],
      dateNum: d.getDate(),
      isToday: idx === jsDay,
      hasActivity: historyDates.has(iso),
    };
  });
}

export function DailiesView({
  state,
  onToggleStep,
  onToggleSub,
  onClaimQuest,
  onClaimChest,
  onClaimAll,
  onRedeemEncounter,
  onToggleDailyCapsule,
  onStartFocus,
  onOpenNewQuest,
  onEditQuest,
}: DailiesViewProps) {
  const dailies = state.quests.filter((q) => q.kind === "daily");
  const sorted = [...dailies].sort((a, b) => {
    const score = (q: Quest) => (q.claimedAt ? 2 : q.completedAt ? 0 : 1);
    return score(a) - score(b);
  });

  const activeDates = new Set(
    state.history.filter((h) => h.activityPoints > 0).map((h) => h.cycleDate)
  );
  if (state.dailyActivityPoints > 0) {
    activeDates.add(state.lastDailyCycle);
  }
  const weekDays = buildWeekDays(activeDates);

  const readyQuests = dailies.filter((q) => q.completedAt && !q.claimedAt).length;
  const readyChests = state.dailyChests.filter(
    (c) => !c.claimed && state.dailyActivityPoints >= c.threshold
  ).length;
  const hasClaimable = readyQuests + readyChests > 0;
  const pct = Math.min(100, state.dailyActivityPoints);
  const resetCountdown = formatCountdownToReset(state.settings.dailyResetHour);
  const monthLabel = new Date().toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return (
    <>
      <section className="hud-card" style={{ padding: 12 }}>
        <div className="section-header" style={{ marginBottom: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 700 }}>{monthLabel}</span>
          <span className="tag-chip tabular" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <Clock size={11} /> Resets in {resetCountdown}
          </span>
        </div>
        <div className="calendar-strip">
          {weekDays.map((day) => (
            <div key={day.label} className={`cal-day ${day.isToday ? "today" : ""}`}>
              <span className="cal-day-name">{day.label}</span>
              <span className="cal-day-num tabular">{day.dateNum}</span>
              <span
                className="cal-dot"
                style={{ opacity: day.hasActivity ? 1 : 0 }}
              />
            </div>
          ))}
        </div>
      </section>

      <section className="hud-card glow">
        <div className="section-header">
          <div>
            <h2 className="section-title">Daily Progress</h2>
            <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginTop: 4 }}>
              <span className="tabular" style={{ fontSize: 26, fontWeight: 800, color: "var(--accent-primary)" }}>
                {state.dailyActivityPoints}
              </span>
              <span className="tabular" style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                / 100 pts
              </span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-sm"
            onClick={onToggleDailyCapsule}
            style={{
              borderColor: state.settings.dailyCapsuleEnabled
                ? "var(--accent-secondary)"
                : "var(--border-hud)",
              color: state.settings.dailyCapsuleEnabled
                ? "var(--accent-secondary)"
                : "var(--text-secondary)",
            }}
          >
            <Radio size={12} />
            Capsule {state.settings.dailyCapsuleEnabled ? "ON" : "OFF"}
          </button>
        </div>

        <div className="activity-track-wrap">
          <div className="activity-bar-bg">
            <div className="activity-bar-fill" style={{ width: `${pct}%` }} />
          </div>

          <div className="chests-grid">
            {state.dailyChests.map((chest) => {
              const unlocked = state.dailyActivityPoints >= chest.threshold;
              const ready = unlocked && !chest.claimed;
              return (
                <button
                  key={chest.threshold}
                  type="button"
                  className={`chest-node ${ready ? "ready" : ""} ${chest.claimed ? "claimed" : ""}`}
                  disabled={!ready}
                  onClick={() => onClaimChest(chest.threshold)}
                  title={`${chest.tier}: +${chest.shards} Gems`}
                >
                  {chest.claimed ? (
                    <CheckCheck size={16} />
                  ) : ready ? (
                    <Gift size={16} />
                  ) : (
                    <Lock size={15} />
                  )}
                  <span className="chest-pts tabular">{chest.threshold}</span>
                  <span style={{ fontSize: 9.5, opacity: 0.85 }} className="tabular">
                    +{chest.shards}
                    {chest.tickets > 0 ? `+${chest.tickets}T` : ""}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ flex: 1 }}
            disabled={!hasClaimable}
            onClick={onClaimAll}
          >
            <Sparkles size={15} />
            Claim All {hasClaimable ? `(${readyQuests + readyChests})` : ""}
          </button>
        </div>
      </section>

      <section className="hud-card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700 }}>
            <BatteryCharging size={16} style={{ color: "var(--accent-secondary)" }} />
            <span>Bonus Points</span>
            <span className="tag-chip accent tabular">
              {state.profile.encounterPoints}/{state.profile.maxEncounterPoints}
            </span>
          </div>
          <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 2 }}>
            Banked from Project subtasks • Redeem for +25 Daily Pts
          </div>
        </div>
        <button
          type="button"
          className="btn btn-sm btn-cyan"
          disabled={state.profile.encounterPoints <= 0 || state.dailyActivityPoints >= 100}
          onClick={onRedeemEncounter}
        >
          Redeem +25
        </button>
      </section>

      <div className="section-header" style={{ marginTop: 2 }}>
        <h3 className="section-title">Daily Tasks ({dailies.length})</h3>
        <button type="button" className="btn btn-sm btn-primary" onClick={onOpenNewQuest}>
          <Plus size={14} /> Add Task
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
