import { Check, Gem, Lock, Plus, Shield, Sparkles, Ticket } from "lucide-react";
import { useState } from "react";
import { REWARD_ICONS } from "../components/Editors";
import { actions } from "../engine";
import { DUST_PRICES, GEMS_PER_TICKET } from "../engine/actions";
import { CosmeticItem, WarpResultItem } from "../types/quests";
import { ViewCtx } from "./shared";

type Tab = "draw" | "rewards" | "style" | "exchange";

const THEME_SWATCH: Record<string, [string, string, string]> = {
  "night-ops": ["#0b0d12", "#ff8a1f", "#eef1f6"],
  "clean-light": ["#eef0f4", "#e8590c", "#10141c"],
  "slate-dark": ["#0a0f19", "#4dabf7", "#ecf2fb"],
  "sage-forest": ["#0a100d", "#51cf66", "#ecf4ef"],
  "sunset-coral": ["#110a17", "#ff5d8f", "#5ec8ff"],
  "lavender-ink": ["#0b0a14", "#9775fa", "#f1effc"],
};

export function ShopView(ctx: ViewCtx & { onWarp: (r: WarpResultItem[]) => void }) {
  const { game } = ctx;
  const state = game.state!;
  const p = state.profile;
  const [tab, setTab] = useState<Tab>("draw");

  const equipped = (c: CosmeticItem) =>
    (c.kind === "theme" && p.equippedTheme === c.value) || (c.kind === "title" && p.equippedTitle === c.value) || (c.kind === "frame" && p.equippedFrame === c.value);

  const warp = (n: number) => {
    const r = game.act((s, now) => actions.performWarp(s, now, n, Math.random));
    if (r) ctx.onWarp(r.results);
  };

  return (
    <>
      <div className="page-title">
        <h1>Shop</h1>
        <span className="coin" title="Dust">
          <Sparkles size={14} color="var(--r4)" /> {p.starlightDust}
        </span>
      </div>

      <div className="segtabs" role="tablist">
        {(
          [
            ["draw", "Draw"],
            ["rewards", "Rewards"],
            ["style", "Style"],
            ["exchange", "Exchange"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {tab === "draw" && (
        <>
          <section className="banner">
            <div className="eyebrow" style={{ color: "var(--r5)" }}>
              Standard banner
            </div>
            <h2 style={{ marginTop: 8 }}>Supply drop</h2>
            <p className="muted" style={{ marginTop: 6, fontSize: 13.5, maxWidth: 300 }}>
              Themes, titles, avatar frames and streak shields. Duplicates turn into Dust.
            </p>
            <div className="pity">
              <div>
                <div className="spread" style={{ fontSize: 12 }}>
                  <span className="faint">4★ pity</span>
                  <b className="num">{Math.max(0, 10 - p.pity4)} left</b>
                </div>
                <div className="pity__bar" style={{ ["--rc" as string]: "var(--r4)" }}>
                  <i style={{ width: `${(p.pity4 / 10) * 100}%` }} />
                </div>
              </div>
              <div>
                <div className="spread" style={{ fontSize: 12 }}>
                  <span className="faint">★4★ pity</span>
                  <b className="num">{Math.max(0, 50 - p.pity5)} left</b>
                </div>
                <div className="pity__bar">
                  <i style={{ width: `${(p.pity5 / 50) * 100}%` }} />
                </div>
              </div>
            </div>
            <div className="grid-2" style={{ marginTop: 16 }}>
              <button type="button" className="btn" disabled={p.warpTickets < 1} onClick={() => warp(1)}>
                <Ticket size={15} color="var(--gold)" /> Draw ×1
              </button>
              <button type="button" className="btn btn--primary" disabled={p.warpTickets < 10} onClick={() => warp(10)}>
                Draw ×10
              </button>
            </div>
            <p className="faint" style={{ fontSize: 11.5, marginTop: 10 }}>
              Rates: ★★★★★ 2% · ★★★★ 12% · ★★★ 86%. Tickets come from crates, check-ins and the season pass — never real money.
            </p>
          </section>
        </>
      )}

      {tab === "rewards" && (
        <>
          <p className="muted" style={{ fontSize: 13.5 }}>
            Spend Gems on real-life treats. You set the prices.
          </p>
          <div className="stack">
            {state.irlRewards.map((r) => {
              const Icon = REWARD_ICONS[r.icon] ?? REWARD_ICONS.gift;
              const afford = p.shards >= r.costShards;
              return (
                <div key={r.id} className="tile">
                  <button type="button" className="tile__icon" onClick={() => ctx.openReward(r)} aria-label={`Edit ${r.title}`}>
                    <Icon size={19} />
                  </button>
                  <div className="tile__body">
                    <div className="tile__title">{r.title}</div>
                    <div className="tile__sub">
                      {r.description || "—"}
                      {r.redemptionCount ? ` · redeemed ${r.redemptionCount}×` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`btn btn--sm ${afford ? "btn--primary" : ""}`}
                    disabled={!afford}
                    onClick={() => game.act((s, n) => actions.redeemIrlReward(s, n, r.id), { toast: `Enjoy: ${r.title}` })}
                  >
                    <Gem size={13} /> {r.costShards}
                  </button>
                </div>
              );
            })}
            <button type="button" className="done-toggle" onClick={() => ctx.openReward(null)}>
              <Plus size={14} /> Add a reward
            </button>
          </div>
        </>
      )}

      {tab === "style" &&
        (["theme", "title", "frame"] as const).map((kind) => (
          <section key={kind} className="stack">
            <div className="sec">
              <span className="sec__title">{kind === "theme" ? "Themes" : kind === "title" ? "Titles" : "Avatar frames"}</span>
            </div>
            <div className="cosmetics">
              {game.catalog
                .filter((c) => c.kind === kind)
                .map((c) => {
                  const owned = p.unlockedCosmetics.includes(c.id);
                  const on = equipped(c);
                  const sw = THEME_SWATCH[c.value];
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className="cosmetic"
                      data-rarity={c.rarity}
                      data-locked={!owned}
                      data-equipped={on}
                      disabled={!owned || on}
                      onClick={() => game.act((s, n) => actions.equipCosmetic(s, n, c.id), { toast: `Equipped ${c.name}` })}
                    >
                      {kind === "theme" && sw && (
                        <span className="swatch" style={{ background: sw[0] }}>
                          <i style={{ background: sw[1] }} />
                          <i style={{ background: sw[2] }} />
                        </span>
                      )}
                      {kind === "frame" && (
                        <span className="avatar" data-frame={c.value} style={{ width: 36, height: 36, fontSize: 15 }}>
                          {p.commanderName.charAt(0).toUpperCase()}
                        </span>
                      )}
                      <span className="spread">
                        <span style={{ fontWeight: 650, fontSize: 13.5 }}>{c.name}</span>
                        {on ? <Check size={15} color="var(--accent)" /> : !owned ? <Lock size={13} color="var(--text-3)" /> : null}
                      </span>
                      <span style={{ color: `var(--r${c.rarity})`, fontSize: 11 }}>{"★".repeat(c.rarity)}</span>
                    </button>
                  );
                })}
            </div>
          </section>
        ))}

      {tab === "exchange" && (
        <div className="stack">
          <div className="tile">
            <span className="tile__icon">
              <Ticket size={19} color="var(--gold)" />
            </span>
            <div className="tile__body">
              <div className="tile__title">Draw ticket</div>
              <div className="tile__sub">{GEMS_PER_TICKET} Gems each</div>
            </div>
            <button type="button" className="btn btn--sm" disabled={p.shards < GEMS_PER_TICKET} onClick={() => game.act((s, n) => actions.convertShardsToTickets(s, n, 1), { toast: "+1 ticket" })}>
              ×1
            </button>
            <button type="button" className="btn btn--sm" disabled={p.shards < GEMS_PER_TICKET * 5} onClick={() => game.act((s, n) => actions.convertShardsToTickets(s, n, 5), { toast: "+5 tickets" })}>
              ×5
            </button>
          </div>
          <div className="tile">
            <span className="tile__icon">
              <Shield size={19} color="var(--r3)" />
            </span>
            <div className="tile__body">
              <div className="tile__title">Streak shield</div>
              <div className="tile__sub">
                {DUST_PRICES["streak-shield"]} Dust · you have {p.streakShields}/3
              </div>
            </div>
            <button
              type="button"
              className="btn btn--sm"
              disabled={p.starlightDust < DUST_PRICES["streak-shield"] || p.streakShields >= 3}
              onClick={() => game.act((s, n) => actions.buyDustItem(s, n, "streak-shield"), { present: "reward" })}
            >
              <Sparkles size={13} /> {DUST_PRICES["streak-shield"]}
            </button>
          </div>
          <div className="tile">
            <span className="tile__icon">
              <Ticket size={19} color="var(--gold)" />
            </span>
            <div className="tile__body">
              <div className="tile__title">Ticket from Dust</div>
              <div className="tile__sub">{DUST_PRICES.ticket} Dust</div>
            </div>
            <button type="button" className="btn btn--sm" disabled={p.starlightDust < DUST_PRICES.ticket} onClick={() => game.act((s, n) => actions.buyDustItem(s, n, "ticket"), { present: "reward" })}>
              <Sparkles size={13} /> {DUST_PRICES.ticket}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
