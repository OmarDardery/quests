import { ChevronDown, Pause, Play, Square } from "lucide-react";
import { FocusSession, Task } from "../types/quests";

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
  task: Task | null;
  onMinimize: () => void;
  onTogglePause: () => void;
  onComplete: () => void;
  onStop: () => void;
  onToggleChecklist: (taskId: string, itemId: string) => void;
}

export function FocusOverlay({ session, open, task, onMinimize, onTogglePause, onComplete, onStop, onToggleChecklist }: OverlayProps) {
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
        <span className="label">{session.isPaused ? "Paused" : "Focus"}</span>
      </div>

      <div className="focus-ring">
        <svg viewBox="0 0 100 100" aria-hidden>
          <circle cx="50" cy="50" r={R} fill="none" stroke="var(--line)" strokeWidth="3" />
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
            style={{ transition: "stroke-dashoffset 1s linear" }}
          />
        </svg>
        <div className="focus-ring__label">
          <span className="focus-ring__time" role="timer">
            {formatMmSs(session.remainingSeconds)}
          </span>
          <span className="label">of {Math.round(session.totalSeconds / 60)} min</span>
        </div>
      </div>

      <div style={{ textAlign: "center" }}>
        <div className="h2">
          {session.title}
        </div>
      </div>

      {task && task.checklist.length > 0 && (
        <ul className="checklist card" style={{ marginTop: 18 }}>
          {task.checklist.map((c) => (
            <li key={c.id}>
              <label>
                <input type="checkbox" checked={c.done} onChange={() => onToggleChecklist(task.id, c.id)} />
                <span>{c.title}</span>
              </label>
            </li>
          ))}
        </ul>
      )}

      <div style={{ flex: 1 }} />
      <div className="row" style={{ gap: 10 }}>
        <button type="button" className="btn btn--icon" style={{ width: 54, height: 54 }} onClick={onStop} aria-label="Stop timer">
          <Square size={18} />
        </button>
        <button type="button" className="btn" style={{ flex: 1, height: 54 }} onClick={onTogglePause}>
          {session.isPaused ? <Play size={18} /> : <Pause size={18} />}
          {session.isPaused ? "Resume" : "Pause"}
        </button>
        <button type="button" className="btn btn--primary" style={{ flex: 1.3, height: 54 }} onClick={onComplete}>
          Done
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
        <div className="muted ellipsis" style={{ fontSize: 13 }}>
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
