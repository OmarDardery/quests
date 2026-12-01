import { useEffect, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { Campaign, Quest, QuestKind, Realm, UpsertQuestPayload } from "../types/quests";

interface QuestEditorModalProps {
  open: boolean;
  initialQuest: Quest | null;
  defaultKind: QuestKind;
  defaultCampaignId: string | null;
  campaigns: Campaign[];
  onClose: () => void;
  onSave: (payload: UpsertQuestPayload) => Promise<unknown>;
  onDelete?: (id: string) => Promise<unknown>;
}

export function QuestEditorModal({
  open,
  initialQuest,
  defaultKind,
  defaultCampaignId,
  campaigns,
  onClose,
  onSave,
  onDelete,
}: QuestEditorModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState<QuestKind>(defaultKind);
  const [campaignId, setCampaignId] = useState<string | null>(defaultCampaignId);
  const [realm, setRealm] = useState<Realm>("course");
  const [rarity, setRarity] = useState(4);
  const [activityPoints, setActivityPoints] = useState(25);
  const [targetCount, setTargetCount] = useState(1);
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [dueDate, setDueDate] = useState("");
  const [subObjectives, setSubObjectives] = useState<string[]>([]);
  const [newSub, setNewSub] = useState("");

  useEffect(() => {
    if (!open) return;
    if (initialQuest) {
      setTitle(initialQuest.title);
      setDescription(initialQuest.description);
      setKind(initialQuest.kind);
      setCampaignId(initialQuest.campaignId);
      setRealm(initialQuest.realm);
      setRarity(initialQuest.rarity);
      setActivityPoints(initialQuest.activityPoints);
      setTargetCount(initialQuest.targetCount);
      setFocusMinutes(initialQuest.focusMinutes);
      setDueDate(initialQuest.dueDate ?? "");
      setSubObjectives(initialQuest.subObjectives.map((s) => s.title));
    } else {
      setTitle("");
      setDescription("");
      setKind(defaultKind);
      setCampaignId(defaultCampaignId);
      setRealm("course");
      setRarity(4);
      setActivityPoints(defaultKind === "weekly" ? 125 : defaultKind === "daily" ? 25 : 0);
      setTargetCount(defaultKind === "weekly" ? 3 : 1);
      setFocusMinutes(25);
      setDueDate("");
      setSubObjectives([]);
    }
    setNewSub("");
  }, [open, initialQuest, defaultKind, defaultCampaignId]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onSave({
      id: initialQuest?.id ?? null,
      title,
      description,
      kind,
      campaignId: kind === "story" || kind === "side" ? campaignId : null,
      realm,
      rarity,
      activityPoints: kind === "daily" || kind === "weekly" ? activityPoints : 0,
      targetCount,
      subObjectives,
      focusMinutes,
      dueDate: dueDate.trim() || null,
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal-sheet" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <div className="section-header">
          <h3 style={{ margin: 0, fontSize: 16 }}>
            {initialQuest ? "Edit Task" : "New Task"}
          </h3>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <label className="field-label">
          Task Title
          <input
            className="hud-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Complete Linear Algebra Problem Set"
            required
          />
        </label>

        <label className="field-label">
          Notes
          <textarea
            className="hud-textarea"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional context or checklist notes..."
          />
        </label>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <label className="field-label">
            Schedule Type
            <select
              className="hud-select"
              value={kind}
              onChange={(e) => setKind(e.target.value as QuestKind)}
            >
              <option value="daily">Daily Habit / Task</option>
              <option value="weekly">Weekly Goal</option>
              <option value="story">Project Milestone</option>
              <option value="side">One-Off Task</option>
            </select>
          </label>

          <label className="field-label">
            Category
            <select
              className="hud-select"
              value={realm}
              onChange={(e) => setRealm(e.target.value as Realm)}
            >
              <option value="course">Course</option>
              <option value="project">Project</option>
              <option value="career">Career</option>
              <option value="health">Health</option>
              <option value="personal">Personal</option>
            </select>
          </label>
        </div>

        {(kind === "story" || kind === "side") && campaigns.length > 0 && (
          <label className="field-label">
            Course / Project
            <select
              className="hud-select"
              value={campaignId ?? ""}
              onChange={(e) => setCampaignId(e.target.value || null)}
            >
              <option value="">Standalone Task</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
          <label className="field-label">
            Priority Tier
            <select
              className="hud-select"
              value={rarity}
              onChange={(e) => setRarity(Number(e.target.value))}
            >
              <option value={3}>3★ Normal</option>
              <option value={4}>4★ High</option>
              <option value={5}>5★ Major</option>
            </select>
          </label>

          <label className="field-label">
            Target Steps
            <input
              className="hud-input tabular"
              type="number"
              min={1}
              max={50}
              value={targetCount}
              onChange={(e) => setTargetCount(Math.max(1, Number(e.target.value)))}
            />
          </label>

          <label className="field-label">
            Focus (Min)
            <input
              className="hud-input tabular"
              type="number"
              min={5}
              max={180}
              value={focusMinutes}
              onChange={(e) => setFocusMinutes(Math.max(5, Number(e.target.value)))}
            />
          </label>
        </div>

        {(kind === "daily" || kind === "weekly") && (
          <label className="field-label">
            Activity Points ({kind === "daily" ? "towards 100" : "towards 500"})
            <input
              className="hud-input tabular"
              type="number"
              min={5}
              max={kind === "daily" ? 100 : 500}
              value={activityPoints}
              onChange={(e) => setActivityPoints(Math.max(5, Number(e.target.value)))}
            />
          </label>
        )}

        <label className="field-label">
          Due Date (Optional)
          <input
            className="hud-input"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </label>

        <div className="field-label">
          Subtasks (Grants Bonus Points inside Projects)
          <div style={{ display: "flex", gap: 6 }}>
            <input
              className="hud-input"
              value={newSub}
              onChange={(e) => setNewSub(e.target.value)}
              placeholder="Add checklist step..."
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (newSub.trim()) {
                    setSubObjectives((prev) => [...prev, newSub.trim()]);
                    setNewSub("");
                  }
                }
              }}
            />
            <button
              type="button"
              className="btn"
              onClick={() => {
                if (newSub.trim()) {
                  setSubObjectives((prev) => [...prev, newSub.trim()]);
                  setNewSub("");
                }
              }}
            >
              <Plus size={15} />
            </button>
          </div>
          {subObjectives.map((sub, idx) => (
            <div
              key={`${sub}-${idx}`}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "6px 10px",
                borderRadius: 8,
                background: "var(--bg-card-subtle)",
                fontSize: 12.5,
                color: "var(--text-primary)",
              }}
            >
              <span>{sub}</span>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setSubObjectives((prev) => prev.filter((_, i) => i !== idx))}
              >
                <X size={13} />
              </button>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
          {initialQuest && onDelete && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={async () => {
                await onDelete(initialQuest.id);
                onClose();
              }}
            >
              <Trash2 size={15} /> Delete
            </button>
          )}
          <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
            {initialQuest ? "Save Task" : "Add Task"}
          </button>
        </div>
      </form>
    </div>
  );
}
