import { CheckCircle2, ChevronDown, Pause, Play, Radio, Square } from "lucide-react";
import { FocusSession, Quest } from "../types/quests";
import { formatMmSs } from "./FocusMiniBar";

interface FocusOverlayProps {
  session: FocusSession | null;
  open: boolean;
  quest: Quest | null;
  capsuleEnabled: boolean;
  onMinimize: () => void;
  onTogglePause: () => void;
  onComplete: () => void;
  onStop: () => void;
  onToggleSubObjective: (questId: string, subId: string) => void;
}

export function FocusOverlay({
  session,
  open,
  quest,
  capsuleEnabled,
  onMinimize,
  onTogglePause,
  onComplete,
  onStop,
  onToggleSubObjective,
}: FocusOverlayProps) {
  if (!session || !open) return null;

  const progress = Math.max(
    0,
    Math.min(1, (session.totalSeconds - session.remainingSeconds) / Math.max(1, session.totalSeconds))
  );
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - progress);

  return (
    <div className="modal-backdrop center" onClick={onMinimize}>
      <div
        className="modal-sheet hud-card glow"
        onClick={(e) => e.stopPropagation()}
        style={{ padding: 20, gap: 16 }}
      >
        <div className="section-header">
          <span className="tag-chip accent" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <Radio size={11} />
            {capsuleEnabled ? "Android Capsule Synced" : "Focus Mode"}
          </span>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onMinimize}>
            <ChevronDown size={15} /> Minimize
          </button>
        </div>

        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.08em" }}>
            {session.subtitle}
          </div>
          <h2 style={{ margin: "4px 0 0", fontSize: 18 }}>{session.title}</h2>
        </div>

        <div style={{ position: "relative", width: 200, height: 200, margin: "0 auto" }}>
          <svg width="200" height="200" viewBox="0 0 200 200">
            <circle
              cx="100"
              cy="100"
              r={radius}
              fill="none"
              stroke="var(--border-hud)"
              strokeWidth="10"
            />
            <circle
              cx="100"
              cy="100"
              r={radius}
              fill="none"
              stroke={session.isPaused ? "var(--accent-secondary)" : "var(--accent-primary)"}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              transform="rotate(-90 100 100)"
              style={{ transition: "stroke-dashoffset 0.6s linear" }}
            />
          </svg>
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <span className="tabular" style={{ fontSize: 34, fontWeight: 800 }}>
              {formatMmSs(session.remainingSeconds)}
            </span>
            <span style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>
              {session.isPaused ? "PAUSED" : "FOCUS ACTIVE"}
            </span>
          </div>
        </div>

        {quest && quest.subObjectives.length > 0 && (
          <div className="sub-list">
            {quest.subObjectives.map((sub) => (
              <button
                key={sub.id}
                type="button"
                className={`sub-item ${sub.completed ? "done" : ""}`}
                onClick={() => onToggleSubObjective(quest.id, sub.id)}
              >
                <CheckCircle2
                  size={15}
                  style={{
                    color: sub.completed ? "var(--success)" : "var(--text-muted)",
                    flexShrink: 0,
                  }}
                />
                <span>{sub.title}</span>
              </button>
            ))}
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
          <button type="button" className="btn" onClick={onTogglePause}>
            {session.isPaused ? <Play size={15} /> : <Pause size={15} />}
            {session.isPaused ? "Resume" : "Pause"}
          </button>
          <button type="button" className="btn btn-primary" onClick={onComplete}>
            <CheckCircle2 size={15} /> Finish
          </button>
          <button type="button" className="btn btn-danger" onClick={onStop}>
            <Square size={14} /> Abort
          </button>
        </div>
      </div>
    </div>
  );
}
