import { Gem, Ticket } from "lucide-react";
import { PlayerProfile } from "../types/quests";

export function TopBar({ profile, onOpenShop }: { profile: PlayerProfile; onOpenShop: () => void }) {
  const pct = Math.min(100, Math.round((profile.xp / Math.max(1, profile.xpToNext)) * 100));
  return (
    <header className="topbar">
      <div className="avatar" data-frame={profile.equippedFrame} aria-hidden>
        {profile.commanderName.trim().charAt(0).toUpperCase() || "Q"}
        <span className="avatar__lvl">{profile.level}</span>
      </div>
      <div className="who">
        <div className="who__name">{profile.commanderName}</div>
        <div className="who__title">{profile.equippedTitle}</div>
        <div className="xpbar" role="progressbar" aria-label="XP to next level" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${pct}%` }} />
        </div>
      </div>
      <button type="button" className="wallet" onClick={onOpenShop} aria-label="Open shop">
        <span className="coin coin--gem">
          <Gem size={14} /> {profile.shards.toLocaleString()}
        </span>
        <span className="coin coin--ticket">
          <Ticket size={14} /> {profile.warpTickets}
        </span>
      </button>
    </header>
  );
}
