import { Check, ChevronDown, Pause, Play, Square } from "lucide-react";
import { FocusSession, Quest } from "../types/quests";

export function formatMmSs(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

interface OverlayProps {
  session: FocusSession | null;
  open: boolean;
  quest: Quest | null;
  onMinimize: () => void;
  onTogglePause: () => void;
  onComplete: () => void;
  onStop: () => void;
  onToggleObjective: (questId: string, subId: string) => void;
}

export function FocusOverlay({ session, open, quest, onMinimize, onTogglePause, onComplete, onStop, onToggleObjective }: OverlayProps) {
  if (!session || !open) return null;
  const R = 46;
  const C = 2 * Math.PI * R;
  const done = 1 - session.remainingSeconds / Math.max(1, session.totalSeconds);
  return (
    <div className="focus-ov" role="dialog" aria-label="Focus session">
      <div className="spread">
        <button type="button" className="btn btn--sm btn--quiet" onClick={onMinimize}>
          <ChevronDown size={16} /> Minimize
        </button>
        <span className="eyebrow">{session.isPaused ? "Paused" : "Focus op in progress"}</span>
      </div>

      <div className="focus-ring">
        <svg viewBox="0 0 100 100" aria-hidden>
          <circle cx="50" cy="50" r={R} fill="none" stroke="var(--surface-3)" strokeWidth="3" />
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - done)}
            style={{ transition: "stroke-dashoffset 1s linear", filter: "drop-shadow(0 0 6px var(--accent-glow))" }}
          />
        </svg>
        <div className="focus-ring__label">
          <span className="focus-ring__time" role="timer">
            {formatMmSs(session.remainingSeconds)}
          </span>
          <span className="faint">of {Math.round(session.totalSeconds / 60)} min</span>
        </div>
      </div>

      <div style={{ textAlign: "center" }}>
        <div className="display" style={{ fontSize: 24 }}>
          {session.title}
        </div>
      </div>

      {quest && quest.subObjectives.length > 0 && (
        <div className="card" style={{ marginTop: 18 }}>
          <div className="objectives" style={{ marginTop: 0 }}>
            {quest.subObjectives.map((o) => (
              <button key={o.id} type="button" className="objective" data-on={o.completed} onClick={() => onToggleObjective(quest.id, o.id)}>
                <span className="objective__box">
                  <Check size={12} strokeWidth={3.5} />
                </span>
                {o.title}
              </button>
            ))}
          </div>
        </div>
      )}

      <div style={{ flex: 1 }} />
      <div className="row" style={{ gap: 10 }}>
        <button type="button" className="btn btn--icon" style={{ width: 54, height: 54 }} onClick={onStop} aria-label="Abort session">
          <Square size={18} />
        </button>
        <button type="button" className="btn" style={{ flex: 1, height: 54 }} onClick={onTogglePause}>
          {session.isPaused ? <Play size={18} /> : <Pause size={18} />}
          {session.isPaused ? "Resume" : "Pause"}
        </button>
        <button type="button" className="btn btn--primary" style={{ flex: 1.3, height: 54 }} onClick={onComplete}>
          Complete
        </button>
      </div>
    </div>
  );
}

export function FocusBar({ session, onExpand, onTogglePause }: { session: FocusSession; onExpand: () => void; onTogglePause: () => void }) {
  return (
    <div className="focusbar">
      <button type="button" style={{ flex: 1, minWidth: 0, textAlign: "left" }} onClick={onExpand}>
        <div className="focusbar__time">{formatMmSs(session.remainingSeconds)}</div>
        <div className="faint" style={{ fontSize: 12.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {session.isPaused ? "Paused · " : ""}
          {session.title}
        </div>
      </button>
      <button type="button" className="btn btn--icon" onClick={onTogglePause} aria-label={session.isPaused ? "Resume" : "Pause"}>
        {session.isPaused ? <Play size={17} /> : <Pause size={17} />}
      </button>
    </div>
  );
}
