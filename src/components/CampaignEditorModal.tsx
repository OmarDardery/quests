import { useEffect, useState } from "react";
import { Trash2, X } from "lucide-react";
import { Campaign, Realm, UpsertCampaignPayload } from "../types/quests";

interface CampaignEditorModalProps {
  open: boolean;
  initialCampaign: Campaign | null;
  onClose: () => void;
  onSave: (payload: UpsertCampaignPayload) => Promise<unknown>;
  onDelete?: (id: string) => Promise<unknown>;
}

const ACCENTS = ["#2563EB", "#0D9488", "#7C3AED", "#D97706", "#E11D48"];

export function CampaignEditorModal({
  open,
  initialCampaign,
  onClose,
  onSave,
  onDelete,
}: CampaignEditorModalProps) {
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [realm, setRealm] = useState<Realm>("course");
  const [rarity, setRarity] = useState(5);
  const [accentColor, setAccentColor] = useState(ACCENTS[0]);
  const [arcBonusShards, setArcBonusShards] = useState(180);

  useEffect(() => {
    if (!open) return;
    if (initialCampaign) {
      setTitle(initialCampaign.title);
      setSubtitle(initialCampaign.subtitle);
      setRealm(initialCampaign.realm);
      setRarity(initialCampaign.rarity);
      setAccentColor(initialCampaign.accentColor);
      setArcBonusShards(initialCampaign.arcBonusShards);
    } else {
      setTitle("");
      setSubtitle("");
      setRealm("course");
      setRarity(5);
      setAccentColor(ACCENTS[0]);
      setArcBonusShards(180);
    }
  }, [open, initialCampaign]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onSave({
      id: initialCampaign?.id ?? null,
      title,
      subtitle,
      realm,
      rarity,
      accentColor,
      arcBonusShards,
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal-sheet" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="section-header">
          <h3 style={{ margin: 0, fontSize: 16 }}>
            {initialCampaign ? "Edit Course / Project" : "New Course / Project"}
          </h3>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <label className="field-label">
          Project or Course Name
          <input
            className="hud-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Distributed Systems Course or Mobile App Launch"
            required
          />
        </label>

        <label className="field-label">
          Subtitle / Goal
          <input
            className="hud-input"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="e.g. Spring Semester • Final Exam Prep"
          />
        </label>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <label className="field-label">
            Realm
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

          <label className="field-label">
            Completion Bonus (Gems)
            <input
              className="hud-input tabular"
              type="number"
              min={40}
              max={1000}
              value={arcBonusShards}
              onChange={(e) => setArcBonusShards(Math.max(40, Number(e.target.value)))}
            />
          </label>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)" }}>
            Color Tag
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            {ACCENTS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setAccentColor(c)}
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: "50%",
                  background: c,
                  border: accentColor === c ? "2px solid var(--text-primary)" : "2px solid transparent",
                  cursor: "pointer",
                }}
              />
            ))}
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
          {initialCampaign && onDelete && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={async () => {
                await onDelete(initialCampaign.id);
                onClose();
              }}
            >
              <Trash2 size={15} /> Delete
            </button>
          )}
          <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
            {initialCampaign ? "Save Changes" : "Create Project"}
          </button>
        </div>
      </form>
    </div>
  );
}
