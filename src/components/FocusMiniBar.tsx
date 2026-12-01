import { Pause, Play, Radio, Square } from "lucide-react";
import { FocusSession } from "../types/quests";

interface FocusMiniBarProps {
  session: FocusSession;
  onExpand: () => void;
  onTogglePause: () => void;
  onStop: () => void;
}

export function formatMmSs(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function FocusMiniBar({ session, onExpand, onTogglePause, onStop }: FocusMiniBarProps) {
  return (
    <div className="focus-minibar">
      <button
        type="button"
        onClick={onExpand}
        style={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          alignItems: "center",
          gap: 10,
          background: "transparent",
          border: "none",
          color: "inherit",
          textAlign: "left",
          cursor: "pointer",
          padding: 0,
        }}
      >
        <Radio size={16} style={{ color: "var(--accent-primary)", flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 700,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {session.title}
          </div>
          <div style={{ fontSize: 10.5, color: "var(--accent-secondary)" }}>
            {session.isPaused ? "Paused • Tap to expand" : "Capsule Active • Tap to expand"}
          </div>
        </div>
      </button>

      <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
        <span className="tabular" style={{ fontSize: 14, fontWeight: 800, color: "var(--accent-primary)" }}>
          {formatMmSs(session.remainingSeconds)}
        </span>
        <button type="button" className="btn btn-sm" onClick={onTogglePause} aria-label="Toggle pause">
          {session.isPaused ? <Play size={13} /> : <Pause size={13} />}
        </button>
        <button type="button" className="btn btn-sm btn-danger" onClick={onStop} aria-label="Stop focus">
          <Square size={12} />
        </button>
      </div>
    </div>
  );
}
