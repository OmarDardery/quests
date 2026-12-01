import { useState } from "react";
import { Check, Coffee, Edit3, Gamepad2, Gem, Gift, Plus, Shield, Sparkles, Star, Ticket, Tv } from "lucide-react";
import { AppState, CosmeticItem, IrlReward, WarpResultItem } from "../types/quests";

interface WarpShopViewProps {
  state: AppState;
  catalog: CosmeticItem[];
  onRedeemIrl: (id: string) => void;
  onNewIrlReward: () => void;
  onEditIrlReward: (reward: IrlReward) => void;
  onConvertShards: (count: number) => void;
  onWarp: (count: number) => Promise<WarpResultItem[] | null>;
  onEquipCosmetic: (id: string) => void;
  onBuyDustItem: (sku: string) => void;
}

function renderRewardIcon(icon: string) {
  switch (icon) {
    case "gamepad":
      return <Gamepad2 size={18} />;
    case "coffee":
      return <Coffee size={18} />;
    case "tv":
      return <Tv size={18} />;
    default:
      return <Gift size={18} />;
  }
}

export function WarpShopView({
  state,
  catalog,
  onRedeemIrl,
  onNewIrlReward,
  onEditIrlReward,
  onConvertShards,
  onWarp,
  onEquipCosmetic,
  onBuyDustItem,
}: WarpShopViewProps) {
  const [subTab, setSubTab] = useState<"irl" | "warp" | "armory">("irl");

  const equippedIdFor = (item: CosmeticItem) => {
    if (item.kind === "theme") return state.profile.equippedTheme === item.value;
    if (item.kind === "title") return state.profile.equippedTitle === item.value;
    if (item.kind === "frame") return state.profile.equippedFrame === item.value;
    return false;
  };

  return (
    <>
      <div className="chip-row" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)" }}>
        <button
          type="button"
          className={`filter-chip ${subTab === "irl" ? "active" : ""}`}
          onClick={() => setSubTab("irl")}
        >
          IRL Shop
        </button>
        <button
          type="button"
          className={`filter-chip ${subTab === "warp" ? "active" : ""}`}
          onClick={() => setSubTab("warp")}
        >
          Reward Draw
        </button>
        <button
          type="button"
          className={`filter-chip ${subTab === "armory" ? "active" : ""}`}
          onClick={() => setSubTab("armory")}
        >
          Themes ({state.profile.starlightDust})
        </button>
      </div>

      {subTab === "irl" && (
        <>
          <div className="section-header">
            <h2 className="section-title">IRL Reward Shop</h2>
            <button type="button" className="btn btn-sm btn-primary" onClick={onNewIrlReward}>
              <Plus size={14} /> Add Reward
            </button>
          </div>

          {state.irlRewards.map((reward) => {
            const affordable = state.profile.shards >= reward.costShards;
            return (
              <div key={reward.id} className="hud-card" style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 12,
                    display: "grid",
                    placeItems: "center",
                    background: "var(--accent-gold-soft)",
                    border: "1px solid var(--border-hud)",
                    color: "var(--accent-gold)",
                    flexShrink: 0,
                  }}
                >
                  {renderRewardIcon(reward.icon)}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{reward.title}</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 2 }}>
                    {reward.description}
                  </div>
                  <div style={{ fontSize: 10.5, color: "var(--text-muted)", marginTop: 3 }}>
                    Redeemed {reward.redemptionCount}x
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => onEditIrlReward(reward)}
                    style={{ padding: "2px 6px" }}
                  >
                    <Edit3 size={12} />
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${affordable ? "btn-primary" : ""}`}
                    disabled={!affordable}
                    onClick={() => onRedeemIrl(reward.id)}
                  >
                    <Gem size={12} />
                    <span className="tabular">{reward.costShards}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </>
      )}

      {subTab === "warp" && (
        <>
          <section className="hud-card glow" style={{ padding: 18 }}>
            <span className="tag-chip accent">Cosmetics & Streak Shields</span>
            <h2 style={{ margin: "8px 0 4px", fontSize: 20 }}>Reward Draw</h2>
            <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.45 }}>
              Use Draw Tickets to unlock 3★–5★ Planner Themes, Profile Titles, Avatar Rings, and
              Streak Shields. 4★ guaranteed every 10 draws; 5★ guaranteed by 50.
            </p>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 14 }}>
              <div className="hud-card" style={{ padding: 10, background: "var(--bg-card-subtle)" }}>
                <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>4★ Guarantee</div>
                <div className="tabular" style={{ fontSize: 18, fontWeight: 800, color: "var(--rarity-4)" }}>
                  {state.profile.pity4} / 10
                </div>
              </div>
              <div className="hud-card" style={{ padding: 10, background: "var(--bg-card-subtle)" }}>
                <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>5★ Guarantee</div>
                <div className="tabular" style={{ fontSize: 18, fontWeight: 800, color: "var(--rarity-5)" }}>
                  {state.profile.pity5} / 50
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-cyan"
                disabled={state.profile.warpTickets < 1}
                onClick={() => void onWarp(1)}
              >
                <Ticket size={15} /> Draw x1
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={state.profile.warpTickets < 10}
                onClick={() => void onWarp(10)}
              >
                <Sparkles size={15} /> Draw x10
              </button>
            </div>
          </section>

          <section className="hud-card">
            <div className="section-header">
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>Ticket Exchange</div>
                <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                  160 Gems = 1 Draw Ticket
                </div>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={state.profile.shards < 160}
                  onClick={() => onConvertShards(1)}
                >
                  +1 Ticket
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  disabled={state.profile.shards < 1600}
                  onClick={() => onConvertShards(10)}
                >
                  +10
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      {subTab === "armory" && (
        <>
          <section className="hud-card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--rarity-4)" }}>
                Token Exchange ({state.profile.starlightDust} Tokens)
              </div>
              <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                Earned from duplicate draws & Season Pass
              </div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm"
                disabled={state.profile.starlightDust < 40}
                onClick={() => onBuyDustItem("streak-shield")}
              >
                <Shield size={12} /> Shield (40)
              </button>
              <button
                type="button"
                className="btn btn-sm btn-cyan"
                disabled={state.profile.starlightDust < 50}
                onClick={() => onBuyDustItem("warp-ticket")}
              >
                <Ticket size={12} /> Ticket (50)
              </button>
            </div>
          </section>

          {catalog
            .filter((item) => item.kind !== "consumable")
            .map((item) => {
              const unlocked = state.profile.unlockedCosmetics.includes(item.id);
              const equipped = equippedIdFor(item);
              return (
                <div
                  key={item.id}
                  className="hud-card"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    opacity: unlocked ? 1 : 0.58,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span className="tag-chip">{item.kind}</span>
                      <span
                        className="tag-chip gold"
                        style={{ display: "inline-flex", alignItems: "center", gap: 2 }}
                      >
                        {item.rarity}
                        <Star size={9} fill="currentColor" />
                      </span>
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 700, marginTop: 4 }}>{item.name}</div>
                    <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                      {item.description}
                    </div>
                  </div>

                  {equipped ? (
                    <span className="tag-chip accent">
                      <Check size={11} style={{ verticalAlign: "middle", marginRight: 2 }} />
                      Active
                    </span>
                  ) : unlocked ? (
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => onEquipCosmetic(item.id)}
                    >
                      Use
                    </button>
                  ) : (
                    <span className="tag-chip">Locked</span>
                  )}
                </div>
              );
            })}
        </>
      )}
    </>
  );
}
