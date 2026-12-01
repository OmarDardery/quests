import { Sparkles, Star } from "lucide-react";
import { WarpResultItem } from "../types/quests";

interface WarpRevealOverlayProps {
  results: WarpResultItem[] | null;
  onClose: () => void;
}

export function WarpRevealOverlay({ results, onClose }: WarpRevealOverlayProps) {
  if (!results || results.length === 0) return null;

  const maxRarity = Math.max(...results.map((r) => r.item.rarity));

  return (
    <div className="modal-backdrop center" onClick={onClose}>
      <div
        className="modal-sheet hud-card glow"
        onClick={(e) => e.stopPropagation()}
        style={{
          padding: 18,
          borderColor:
            maxRarity === 5
              ? "var(--rarity-5)"
              : maxRarity === 4
                ? "var(--rarity-4)"
                : "var(--rarity-3)",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: maxRarity === 5 ? "var(--rarity-5)" : "var(--accent-primary)",
            }}
          >
            Reward Draw Result • {maxRarity}★ Best
          </div>
          <h2 style={{ margin: "4px 0 0", fontSize: 18 }}>Unlocked Items</h2>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: results.length > 1 ? "repeat(2, 1fr)" : "1fr",
            gap: 8,
            maxHeight: "54dvh",
            overflowY: "auto",
          }}
        >
          {results.map((res, idx) => {
            const color =
              res.item.rarity === 5
                ? "var(--rarity-5)"
                : res.item.rarity === 4
                  ? "var(--rarity-4)"
                  : "var(--rarity-3)";
            return (
              <div
                key={`${res.item.id}-${idx}`}
                className="hud-card warp-card"
                style={{
                  animationDelay: `${idx * 45}ms`,
                  borderColor: color,
                  padding: 10,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    fontSize: 11,
                    color,
                    fontWeight: 700,
                  }}
                >
                  <span style={{ display: "inline-flex", gap: 1 }}>
                    {Array.from({ length: res.item.rarity }).map((_, i) => (
                      <Star key={i} size={10} fill="currentColor" />
                    ))}
                  </span>
                  <span>
                    {res.isNew
                      ? "NEW"
                      : res.dustAwarded > 0
                        ? `+${res.dustAwarded} Tokens`
                        : res.bonusShards > 0
                          ? `+${res.bonusShards} Gems`
                          : "+1 Shield"}
                  </span>
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, marginTop: 4 }}>{res.item.name}</div>
                <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>
                  {res.item.kind.toUpperCase()}
                </div>
              </div>
            );
          })}
        </div>

        <button type="button" className="btn btn-primary" onClick={onClose}>
          <Sparkles size={15} /> Collect
        </button>
      </div>
    </div>
  );
}
