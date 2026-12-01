import { useEffect, useState } from "react";
import { Trash2, X } from "lucide-react";
import { IrlReward, UpsertIrlRewardPayload } from "../types/quests";

interface IrlRewardModalProps {
  open: boolean;
  initialReward: IrlReward | null;
  onClose: () => void;
  onSave: (payload: UpsertIrlRewardPayload) => Promise<unknown>;
  onDelete?: (id: string) => Promise<unknown>;
}

const ICONS = ["gamepad", "coffee", "tv", "gift", "music", "book"];

export function IrlRewardModal({
  open,
  initialReward,
  onClose,
  onSave,
  onDelete,
}: IrlRewardModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState("gift");
  const [costShards, setCostShards] = useState(100);

  useEffect(() => {
    if (!open) return;
    if (initialReward) {
      setTitle(initialReward.title);
      setDescription(initialReward.description);
      setIcon(initialReward.icon);
      setCostShards(initialReward.costShards);
    } else {
      setTitle("");
      setDescription("");
      setIcon("gift");
      setCostShards(100);
    }
  }, [open, initialReward]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onSave({
      id: initialReward?.id ?? null,
      title,
      description,
      icon,
      costShards,
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal-sheet" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="section-header">
          <h3 style={{ margin: 0, fontSize: 16 }}>
            {initialReward ? "Edit IRL Reward" : "New IRL Reward"}
          </h3>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <label className="field-label">
          Reward Title
          <input
            className="hud-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Order Ramen / 2h Co-op Night"
            required
          />
        </label>

        <label className="field-label">
          Description
          <input
            className="hud-input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What you get to enjoy guilt-free"
          />
        </label>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <label className="field-label">
            Shard Cost
            <input
              className="hud-input tabular"
              type="number"
              min={10}
              max={5000}
              value={costShards}
              onChange={(e) => setCostShards(Math.max(10, Number(e.target.value)))}
            />
          </label>

          <label className="field-label">
            Icon Tag
            <select className="hud-select" value={icon} onChange={(e) => setIcon(e.target.value)}>
              {ICONS.map((ic) => (
                <option key={ic} value={ic}>
                  {ic}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
          {initialReward && onDelete && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={async () => {
                await onDelete(initialReward.id);
                onClose();
              }}
            >
              <Trash2 size={15} /> Delete
            </button>
          )}
          <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
            Save Reward
          </button>
        </div>
      </form>
    </div>
  );
}
