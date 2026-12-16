import { Bell, CalendarClock, Check, Gem, Minus, Pencil, Play, Plus, Repeat, Skull } from "lucide-react";
import { cycleDay, daysBetween } from "../engine/dates";
import { isBounty } from "../engine/progress";
import { describeRepeat } from "../engine/schedule";
import { BOUNTY_MULTIPLIER } from "../engine/rewards";
import { Quest } from "../types/quests";
import { Stars } from "./Sheet";

interface Props {
  quest: Quest;
  now: Date;
  resetHour: number;
  onComplete: (id: string) => void;
  onStep: (id: string, delta: number) => void;
  onToggleObjective: (questId: string, subId: string) => void;
  onFocus: (q: Quest) => void;
  onEdit: (q: Quest) => void;
  showRepeat?: boolean;
}

function formatDue(due: string, now: Date, resetHour: number): string {
  const diff = daysBetween(cycleDay(now, resetHour), due);
  const d = new Date(`${due}T12:00:00`);
  if (diff === 0) return "Due today";
  if (diff === 1) return "Due tomorrow";
  if (diff === -1) return "1 day overdue";
  if (diff < 0) return `${-diff} days overdue`;
  return `Due ${d.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
}

export function MissionCard({ quest: q, now, resetHour, onComplete, onStep, onToggleObjective, onFocus, onEdit, showRepeat = true }: Props) {
  const done = q.claimedAt !== null;
  const bounty = isBounty(q, now, resetHour);
  const multi = q.targetCount > 1;
  const hasObjectives = q.subObjectives.length > 0;
  const payout = Math.round(q.shardReward * (bounty ? BOUNTY_MULTIPLIER : 1));
  const repeatLabel = showRepeat ? describeRepeat(q) : "";

  const primary = () => {
    if (done) return;
    if (multi) onStep(q.id, 1);
    else onComplete(q.id);
  };

  return (
    <article className="mission" data-rarity={q.rarity} data-done={done} data-bounty={bounty}>
      <button
        type="button"
        className="check"
        data-on={done}
        disabled={done}
        onClick={primary}
        aria-label={done ? `${q.title} passed` : multi ? `Log progress on ${q.title}` : `Complete ${q.title}`}
      >
        {done ? (
          <Check size={20} strokeWidth={3} />
        ) : multi ? (
          <span className="check__count">
            {q.currentCount}/{q.targetCount}
          </span>
        ) : null}
      </button>

      <div className="mission__body">
        <div className="mission__title">{q.title}</div>
        {q.description && !done && <div className="mission__desc">{q.description}</div>}

        {!done && (
          <div className="mission__meta">
            <Stars n={q.rarity} />
            {bounty && (
              <span className="chip chip--danger">
                <Skull size={12} /> Bounty ×1.5
              </span>
            )}
            {q.kind === "side" && q.dueDate && !bounty && (
              <span className="chip">
                <CalendarClock size={12} /> {formatDue(q.dueDate, now, resetHour)}
              </span>
            )}
            {bounty && q.dueDate && <span className="chip">{formatDue(q.dueDate, now, resetHour)}</span>}
            {repeatLabel && repeatLabel !== "Every day" && (
              <span className="chip">
                <Repeat size={11} /> {repeatLabel}
              </span>
            )}
            {q.reminderTime && (
              <span className="chip">
                <Bell size={11} /> {q.reminderTime}
              </span>
            )}
          </div>
        )}

        {multi && !done && (
          <div className="stepper">
            <button type="button" onClick={() => onStep(q.id, -1)} disabled={q.currentCount === 0} aria-label="Decrease">
              <Minus size={15} />
            </button>
            <span className="stepper__val">
              {q.currentCount} / {q.targetCount}
            </span>
            <button type="button" onClick={() => onStep(q.id, 1)} aria-label="Increase">
              <Plus size={15} />
            </button>
          </div>
        )}

        {hasObjectives && !done && (
          <div className="objectives">
            {q.subObjectives.map((o) => (
              <button key={o.id} type="button" className="objective" data-on={o.completed} onClick={() => onToggleObjective(q.id, o.id)}>
                <span className="objective__box">
                  <Check size={12} strokeWidth={3.5} />
                </span>
                {o.title}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mission__side">
        <span className="payout" aria-label={`${payout} gems`}>
          {done ? <Check size={13} color="var(--ok)" /> : <Gem size={13} />}
          {done ? "" : `+${payout}`}
        </span>
        {!done && (
          <div className="mission__tools">
            <button type="button" className="tool" onClick={() => onFocus(q)} aria-label={`Start ${q.focusMinutes} minute focus on ${q.title}`}>
              <Play size={15} />
            </button>
            <button type="button" className="tool" onClick={() => onEdit(q)} aria-label={`Edit ${q.title}`}>
              <Pencil size={14} />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
