import { Flame, Gem, Gift, Package, Shield, Sparkles, Star, Ticket, Trophy } from "lucide-react";
import { ReactNode, useEffect, useState } from "react";
import { Overlay } from "../hooks/useGame";
import { RewardBundle, WarpResultItem } from "../types/quests";

function useCountUp(target: number, ms = 700) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setV(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

function Loot({ r }: { r: RewardBundle }) {
  const items: [number, ReactNode, string][] = [
    [r.shards, <Gem size={16} color="var(--r3)" />, "Gems"],
    [r.xp, <Star size={16} color="var(--accent)" />, "XP"],
    [r.tickets, <Ticket size={16} color="var(--gold)" />, "Tickets"],
    [r.shields, <Shield size={16} color="var(--r3)" />, "Shields"],
    [r.dust, <Sparkles size={16} color="var(--r4)" />, "Dust"],
  ];
  return (
    <div className="loot">
      {items
        .filter(([n]) => n > 0)
        .map(([n, icon, label]) => (
          <span key={label} className="loot__item" aria-label={`${n} ${label}`}>
            {icon} +{n}
          </span>
        ))}
    </div>
  );
}

function MissionPassed({ rewards, bounty, onDone }: { rewards: RewardBundle; bounty: boolean; onDone: () => void }) {
  const gems = useCountUp(rewards.shards);
  const xp = useCountUp(rewards.xp);
  useEffect(() => {
    const id = window.setTimeout(onDone, 1900);
    return () => window.clearTimeout(id);
  }, [onDone]);
  return (
    <div className="ov" onClick={onDone} role="alert" aria-live="assertive">
      <div className="mp__band">
        <div className="mp__title" data-bounty={bounty}>
          {bounty ? "Bounty claimed" : "Mission passed"}
        </div>
        <div className="mp__name">{rewards.claimedLabels[0]}</div>
        <div className="mp__pay">
          <span>
            <Gem size={18} color="var(--r3)" /> +{gems}
          </span>
          <span>
            <Star size={18} color="var(--accent)" /> +{xp} XP
          </span>
        </div>
      </div>
      <div className="mp__hint">Tap to continue</div>
    </div>
  );
}

function DayCleared({ streak, onDone }: { streak: number; onDone: () => void }) {
  return (
    <div className="ov" role="alertdialog" aria-label="Day cleared">
      <div className="dc__ring">
        <b>100</b>
      </div>
      <div className="dc__title">Day cleared</div>
      <div className="dc__sub">
        Every mission on today's contract is done.{" "}
        <span style={{ color: "var(--streak)", fontWeight: 700, whiteSpace: "nowrap" }}>
          <Flame size={14} style={{ verticalAlign: -2 }} fill="currentColor" /> {streak}-day streak
        </span>{" "}
        at reset. Open your Grand Crate.
      </div>
      <button type="button" className="btn btn--primary" style={{ marginTop: 28, minWidth: 200 }} onClick={onDone}>
        Collect
      </button>
    </div>
  );
}

function RewardCard({ rewards, tier, chest, onDone }: { rewards: RewardBundle; tier: number; chest: boolean; onDone: () => void }) {
  const Icon = chest ? (tier >= 5 ? Trophy : tier >= 4 ? Package : Gift) : Sparkles;
  return (
    <div className="ov" onClick={onDone}>
      <div className="reward" data-tier={tier} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={rewards.title}>
        <div className="reward__icon">
          <Icon size={36} />
        </div>
        <h2>{rewards.title}</h2>
        <Loot r={rewards} />
        <button type="button" className="btn btn--primary btn--block" onClick={onDone}>
          Collect
        </button>
      </div>
    </div>
  );
}

function LevelUp({ level, onDone }: { level: number; onDone: () => void }) {
  useEffect(() => {
    const id = window.setTimeout(onDone, 2200);
    return () => window.clearTimeout(id);
  }, [onDone]);
  return (
    <div className="levelup" role="status" onClick={onDone}>
      <Star size={18} fill="currentColor" /> Level {level} · +40 Gems
    </div>
  );
}

export function OverlayHost({ overlay, onDismiss }: { overlay: Overlay | undefined; onDismiss: () => void }) {
  if (!overlay) return null;
  switch (overlay.kind) {
    case "mission":
      return <MissionPassed key={overlay.rewards.claimedLabels[0] + overlay.rewards.shards} rewards={overlay.rewards} bounty={overlay.bounty} onDone={onDismiss} />;
    case "day":
      return <DayCleared streak={overlay.streak} onDone={onDismiss} />;
    case "chest":
      return <RewardCard rewards={overlay.rewards} tier={overlay.tier} chest onDone={onDismiss} />;
    case "reward":
      return <RewardCard rewards={overlay.rewards} tier={4} chest={false} onDone={onDismiss} />;
    case "levelup":
      return <LevelUp level={overlay.level} onDone={onDismiss} />;
  }
}

export function WarpReveal({ results, onClose }: { results: WarpResultItem[] | null; onClose: () => void }) {
  if (!results) return null;
  const best = Math.max(...results.map((r) => r.item.rarity));
  return (
    <div className="ov" onClick={onClose}>
      <div className="eyebrow" style={{ color: `var(--r${best})`, marginBottom: 14 }}>
        {best === 5 ? "★★★★★ Legendary drop" : best === 4 ? "★★★★ Rare drop" : "Drop results"}
      </div>
      <div className="pulls" data-single={results.length === 1} onClick={(e) => e.stopPropagation()}>
        {results.map((r, i) => (
          <div key={i} className="pull" data-rarity={r.item.rarity} style={{ animationDelay: `${i * 70}ms` }}>
            <span>{"★".repeat(r.item.rarity)}</span>
            <span className="pull__name">{r.item.name}</span>
            <span className="faint">
              {r.isNew ? "NEW" : r.dustAwarded ? `+${r.dustAwarded} dust` : r.bonusShards ? `+${r.bonusShards} gems` : r.bonusShields ? "+1 shield" : ""}
            </span>
          </div>
        ))}
      </div>
      <button type="button" className="btn btn--primary" style={{ marginTop: 24, minWidth: 200 }} onClick={onClose}>
        Collect
      </button>
    </div>
  );
}
