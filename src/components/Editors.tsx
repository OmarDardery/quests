import { Coffee, Gamepad2, Gift, Pizza, ShoppingBag, Trash2, Tv } from "lucide-react";
import { useEffect, useState } from "react";
import { Campaign, IrlReward, UpsertCampaignPayload, UpsertIrlRewardPayload } from "../types/quests";
import { Sheet } from "./Sheet";

export const REWARD_ICONS: Record<string, typeof Gift> = {
  gamepad: Gamepad2,
  coffee: Coffee,
  tv: Tv,
  pizza: Pizza,
  shopping: ShoppingBag,
  gift: Gift,
};

const ACCENTS = ["#FF8A1F", "#4DA3FF", "#B07CFF", "#3DDC84", "#FF5D8F", "#FFC53D"];

function DeleteButton({ onDelete }: { onDelete: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <button
      type="button"
      className="btn btn--danger"
      style={{ width: confirm ? "auto" : 44, padding: confirm ? "0 14px" : 0 }}
      onClick={() => (confirm ? onDelete() : setConfirm(true))}
      aria-label="Delete"
    >
      <Trash2 size={17} />
      {confirm && "Delete?"}
    </button>
  );
}

export function CampaignEditor({ open, initial, onClose, onSave, onDelete }: {
  open: boolean;
  initial: Campaign | null;
  onClose: () => void;
  onSave: (p: UpsertCampaignPayload) => boolean;
  onDelete: (id: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [accent, setAccent] = useState(ACCENTS[0]);
  const [rarity, setRarity] = useState(4);
  useEffect(() => {
    if (!open) return;
    setTitle(initial?.title ?? "");
    setSubtitle(initial?.subtitle ?? "");
    setAccent(initial?.accentColor ?? ACCENTS[0]);
    setRarity(initial?.rarity ?? 4);
  }, [open, initial]);

  const save = () => {
    const ok = onSave({
      id: initial?.id ?? null,
      title,
      subtitle,
      realm: initial?.realm ?? "project",
      rarity,
      accentColor: accent,
      arcBonusShards: rarity === 5 ? 240 : rarity === 4 ? 160 : 100,
    });
    if (ok) onClose();
  };

  return (
    <Sheet
      open={open}
      title={initial ? "Edit story" : "New story arc"}
      onClose={onClose}
      footer={
        <>
          {initial && <DeleteButton onDelete={() => { onDelete(initial.id); onClose(); }} />}
          <button type="button" className="btn btn--primary" style={{ flex: 1 }} disabled={!title.trim()} onClick={save}>
            {initial ? "Save" : "Create story"}
          </button>
        </>
      }
    >
      <p className="muted" style={{ fontSize: 13.5 }}>
        A story arc is a bigger goal — a project, a course, a move — broken into missions. Finish them all for a bonus payout.
      </p>
      <div className="field">
        <label htmlFor="c-title">Name</label>
        <input id="c-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Operation: New Apartment" maxLength={60} />
      </div>
      <div className="field">
        <label htmlFor="c-sub">Tagline</label>
        <input id="c-sub" className="input" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="Optional" maxLength={60} />
      </div>
      <div className="field">
        <span className="field__label">Scale · sets the completion bonus</span>
        <div className="choices">
          {[3, 4, 5].map((r) => (
            <button key={r} type="button" className="choice" aria-pressed={rarity === r} onClick={() => setRarity(r)}>
              <span style={{ color: `var(--r${r})` }}>{"★".repeat(r - 2)}</span> {r === 3 ? "Short" : r === 4 ? "Medium" : "Epic"}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <span className="field__label">Colour</span>
        <div className="choices">
          {ACCENTS.map((c) => (
            <button key={c} type="button" className="choice choice--round" aria-pressed={accent === c} aria-label={`Colour ${c}`} onClick={() => setAccent(c)}>
              <span style={{ width: 16, height: 16, borderRadius: 5, background: c }} />
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

export function RewardEditor({ open, initial, onClose, onSave, onDelete }: {
  open: boolean;
  initial: IrlReward | null;
  onClose: () => void;
  onSave: (p: UpsertIrlRewardPayload) => boolean;
  onDelete: (id: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [icon, setIcon] = useState("gift");
  const [cost, setCost] = useState(100);
  useEffect(() => {
    if (!open) return;
    setTitle(initial?.title ?? "");
    setDesc(initial?.description ?? "");
    setIcon(initial?.icon ?? "gift");
    setCost(initial?.costShards ?? 100);
  }, [open, initial]);

  const save = () => {
    if (onSave({ id: initial?.id ?? null, title, description: desc, icon, costShards: cost })) onClose();
  };

  return (
    <Sheet
      open={open}
      title={initial ? "Edit reward" : "New reward"}
      onClose={onClose}
      footer={
        <>
          {initial && <DeleteButton onDelete={() => { onDelete(initial.id); onClose(); }} />}
          <button type="button" className="btn btn--primary" style={{ flex: 1 }} disabled={!title.trim() || cost < 1} onClick={save}>
            {initial ? "Save" : "Add reward"}
          </button>
        </>
      }
    >
      <p className="muted" style={{ fontSize: 13.5 }}>
        Real-life treats you buy with Gems. Price them so they feel earned.
      </p>
      <div className="field">
        <label htmlFor="r-title">Reward</label>
        <input id="r-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Takeout night" maxLength={60} />
      </div>
      <div className="field">
        <label htmlFor="r-desc">Details</label>
        <input id="r-desc" className="input" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Optional" maxLength={100} />
      </div>
      <div className="grid-2">
        <div className="field">
          <label htmlFor="r-cost">Price (Gems)</label>
          <input id="r-cost" className="input" type="number" inputMode="numeric" min={1} value={cost} onChange={(e) => setCost(Number(e.target.value))} />
        </div>
        <div className="field">
          <span className="field__label">Icon</span>
          <div className="choices">
            {Object.entries(REWARD_ICONS).map(([k, Icon]) => (
              <button key={k} type="button" className="choice choice--round" aria-pressed={icon === k} aria-label={k} onClick={() => setIcon(k)}>
                <Icon size={16} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </Sheet>
  );
}
