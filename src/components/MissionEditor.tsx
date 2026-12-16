import { Plus, Sparkles, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Campaign, Quest, QuestKind, RepeatRule, Slot, UpsertQuestPayload } from "../types/quests";
import { Sheet } from "./Sheet";

interface Props {
  open: boolean;
  initial: Quest | null;
  defaults: { kind: QuestKind; campaignId: string | null; dueDate: string | null };
  campaigns: Campaign[];
  today: string;
  onClose: () => void;
  onSave: (p: UpsertQuestPayload) => boolean;
  onDelete: (id: string) => void;
  onBreakdown: (title: string, notes: string, apply: (objectives: string[]) => void) => void;
}

const KINDS: { id: QuestKind; label: string }[] = [
  { id: "daily", label: "Routine" },
  { id: "side", label: "One-off job" },
  { id: "weekly", label: "Weekly" },
  { id: "story", label: "Story" },
];
const SLOTS: { id: Slot; label: string }[] = [
  { id: "morning", label: "Morning" },
  { id: "afternoon", label: "Afternoon" },
  { id: "evening", label: "Evening" },
  { id: "anytime", label: "Anytime" },
];
const DAYS = ["M", "T", "W", "T", "F", "S", "S"];
const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DIFFICULTY = [
  { r: 3, label: "Standard" },
  { r: 4, label: "Hard" },
  { r: 5, label: "Elite" },
];
const WEIGHT = [
  { p: 10, label: "Light" },
  { p: 20, label: "Normal" },
  { p: 40, label: "Heavy" },
];

type RepeatMode = RepeatRule["type"];

export function MissionEditor({ open, initial, defaults, campaigns, today, onClose, onSave, onDelete, onBreakdown }: Props) {
  const [kind, setKind] = useState<QuestKind>("daily");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [mode, setMode] = useState<RepeatMode>("daily");
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4]);
  const [every, setEvery] = useState(2);
  const [monthDay, setMonthDay] = useState(1);
  const [slot, setSlot] = useState<Slot>("anytime");
  const [reminder, setReminder] = useState("");
  const [due, setDue] = useState("");
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [rarity, setRarity] = useState(3);
  const [points, setPoints] = useState(20);
  const [target, setTarget] = useState(1);
  const [objectives, setObjectives] = useState<string[]>([]);
  const [focus, setFocus] = useState(25);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    const q = initial;
    setKind(q?.kind ?? defaults.kind);
    setTitle(q?.title ?? "");
    setNotes(q?.description ?? "");
    const r = q?.repeat ?? { type: "daily" as const };
    setMode(r.type);
    setDays(r.type === "weekdays" ? r.days : [0, 1, 2, 3, 4]);
    setEvery(r.type === "interval" ? r.every : 2);
    setMonthDay(r.type === "monthly" ? r.day : Number(today.slice(8)));
    setSlot(q?.slot ?? "anytime");
    setReminder(q?.reminderTime ?? "");
    setDue(q?.dueDate ?? defaults.dueDate ?? today);
    setCampaignId(q?.campaignId ?? defaults.campaignId ?? campaigns[0]?.id ?? null);
    setRarity(q?.rarity ?? 3);
    setPoints(q?.activityPoints ?? 20);
    setTarget(q?.targetCount ?? 1);
    setObjectives(q?.subObjectives.map((s) => s.title) ?? []);
    setFocus(q?.focusMinutes ?? 25);
    setConfirmDelete(false);
  }, [open, initial, defaults, today, campaigns]);

  const repeat = (): RepeatRule => {
    switch (mode) {
      case "weekdays":
        return { type: "weekdays", days: days.length ? [...days].sort() : [0] };
      case "interval":
        return { type: "interval", every: Math.max(2, every), anchor: initial?.repeat?.type === "interval" ? initial.repeat.anchor : today };
      case "monthly":
        return { type: "monthly", day: Math.min(31, Math.max(1, monthDay)) };
      default:
        return { type: "daily" };
    }
  };

  const save = () => {
    const ok = onSave({
      id: initial?.id ?? null,
      title,
      description: notes,
      kind,
      campaignId: kind === "story" ? campaignId : null,
      realm: initial?.realm ?? "personal",
      rarity,
      activityPoints: points,
      targetCount: target,
      subObjectives: objectives,
      focusMinutes: focus,
      dueDate: kind === "side" ? due || null : null,
      repeat: kind === "daily" ? repeat() : null,
      slot,
      reminderTime: reminder || null,
    });
    if (ok) onClose();
  };

  const footer = (
    <>
      {initial && (
        <button
          type="button"
          className="btn btn--danger btn--icon"
          style={{ width: confirmDelete ? "auto" : 44, paddingInline: confirmDelete ? 14 : 0 }}
          onClick={() => {
            if (!confirmDelete) return setConfirmDelete(true);
            onDelete(initial.id);
            onClose();
          }}
          aria-label="Delete mission"
        >
          <Trash2 size={17} />
          {confirmDelete && "Delete?"}
        </button>
      )}
      <button type="button" className="btn btn--primary" style={{ flex: 1 }} onClick={save} disabled={!title.trim() || (kind === "story" && !campaignId)}>
        {initial ? "Save mission" : "Add mission"}
      </button>
    </>
  );

  return (
    <Sheet open={open} title={initial ? "Edit mission" : "New mission"} onClose={onClose} footer={footer}>
      <div className="field">
        <label htmlFor="m-title">Mission</label>
        <input id="m-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Clean the kitchen" maxLength={80} autoFocus={!initial} />
      </div>

      <div className="field">
        <span className="field__label">Type</span>
        <div className="choices">
          {KINDS.map((k) => (
            <button key={k.id} type="button" className="choice" aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>
              {k.label}
            </button>
          ))}
        </div>
      </div>

      {kind === "daily" && (
        <div className="field">
          <span className="field__label">Repeats</span>
          <div className="choices">
            {(
              [
                ["daily", "Every day"],
                ["weekdays", "On days"],
                ["interval", "Every N days"],
                ["monthly", "Monthly"],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" className="choice" aria-pressed={mode === id} onClick={() => setMode(id)}>
                {label}
              </button>
            ))}
          </div>
          {mode === "weekdays" && (
            <div className="choices" style={{ marginTop: 4 }}>
              {DAYS.map((d, i) => (
                <button
                  key={i}
                  type="button"
                  className="choice choice--round"
                  aria-pressed={days.includes(i)}
                  aria-label={DAY_NAMES[i]}
                  onClick={() => setDays((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]))}
                >
                  {d}
                </button>
              ))}
            </div>
          )}
          {mode === "interval" && (
            <label className="inline-num" style={{ marginTop: 4 }}>
              Every
              <input className="input" type="number" inputMode="numeric" min={2} max={60} value={every} onChange={(e) => setEvery(Number(e.target.value))} />
              days, starting today
            </label>
          )}
          {mode === "monthly" && (
            <label className="inline-num" style={{ marginTop: 4 }}>
              On day
              <input className="input" type="number" inputMode="numeric" min={1} max={31} value={monthDay} onChange={(e) => setMonthDay(Number(e.target.value))} />
              of each month
            </label>
          )}
        </div>
      )}

      {kind === "side" && (
        <div className="field">
          <label htmlFor="m-due">Due</label>
          <input id="m-due" className="input" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          <span className="faint" style={{ fontSize: 12.5 }}>
            Shows on Today from its due date. Past due, it becomes a Bounty worth ×1.5.
          </span>
        </div>
      )}

      {kind === "story" && (
        <div className="field">
          <label htmlFor="m-camp">Story arc</label>
          {campaigns.length ? (
            <select id="m-camp" className="select" value={campaignId ?? ""} onChange={(e) => setCampaignId(e.target.value)}>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          ) : (
            <span className="faint">Create a story arc first in the Story tab.</span>
          )}
        </div>
      )}

      {(kind === "daily" || kind === "side") && (
        <div className="grid-2">
          <div className="field">
            <span className="field__label">Time of day</span>
            <select className="select" value={slot} onChange={(e) => setSlot(e.target.value as Slot)} aria-label="Time of day">
              {SLOTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="m-rem">Reminder</label>
            <div className="row" style={{ gap: 6 }}>
              <input id="m-rem" className="input" type="time" value={reminder} onChange={(e) => setReminder(e.target.value)} />
              {reminder && (
                <button type="button" className="btn btn--icon btn--quiet" onClick={() => setReminder("")} aria-label="Remove reminder">
                  <X size={16} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="field">
        <span className="field__label">Difficulty · sets the payout</span>
        <div className="choices">
          {DIFFICULTY.map((d) => (
            <button key={d.r} type="button" className="choice" aria-pressed={rarity === d.r} onClick={() => setRarity(d.r)}>
              <span style={{ color: `var(--r${d.r})` }}>{"★".repeat(d.r - 2)}</span> {d.label}
            </button>
          ))}
        </div>
      </div>

      {kind === "daily" || kind === "side" ? (
        <div className="field">
          <span className="field__label">Weight · share of the day's progress</span>
          <div className="choices">
            {WEIGHT.map((w) => (
              <button key={w.p} type="button" className="choice" aria-pressed={points === w.p} onClick={() => setPoints(w.p)}>
                {w.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid-2">
        <div className="field">
          <label htmlFor="m-target">Repetitions</label>
          <input id="m-target" className="input" type="number" inputMode="numeric" min={1} max={99} value={target} onChange={(e) => setTarget(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="m-focus">Focus timer (min)</label>
          <input id="m-focus" className="input" type="number" inputMode="numeric" min={5} max={240} value={focus} onChange={(e) => setFocus(Number(e.target.value))} />
        </div>
      </div>

      <div className="field">
        <div className="spread">
          <span className="field__label">Objectives</span>
          <button type="button" className="btn btn--sm btn--quiet" onClick={() => onBreakdown(title, notes, (list) => setObjectives(list))} disabled={!title.trim()}>
            <Sparkles size={14} color="var(--accent)" /> Break down with AI
          </button>
        </div>
        <div className="stack" style={{ gap: 6 }}>
          {objectives.map((o, i) => (
            <div key={i} className="row" style={{ gap: 6 }}>
              <input className="input" value={o} onChange={(e) => setObjectives((cur) => cur.map((x, j) => (j === i ? e.target.value : x)))} aria-label={`Objective ${i + 1}`} />
              <button type="button" className="btn btn--icon btn--quiet" onClick={() => setObjectives((cur) => cur.filter((_, j) => j !== i))} aria-label="Remove objective">
                <X size={16} />
              </button>
            </div>
          ))}
          <button type="button" className="btn btn--sm" onClick={() => setObjectives((cur) => [...cur, ""])}>
            <Plus size={14} /> Add objective
          </button>
        </div>
      </div>

      <div className="field">
        <label htmlFor="m-notes">Notes</label>
        <textarea id="m-notes" className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional briefing" />
      </div>
    </Sheet>
  );
}
