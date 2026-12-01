import { Flame, Gem, Shield, Ticket } from "lucide-react";
import { PlayerProfile } from "../types/quests";

interface CommanderHeaderProps {
  profile: PlayerProfile;
  onOpenWarp: () => void;
}

export function CommanderHeader({ profile, onOpenWarp }: CommanderHeaderProps) {
  const xpPct = Math.min(100, Math.round((profile.xp / Math.max(1, profile.xpToNext)) * 100));
  const initial = (profile.commanderName.trim()[0] || "Q").toUpperCase();

  return (
    <header className="hud-header">
      <div className="hud-header-row">
        <div className="commander-id">
          <div className={`avatar-badge ${profile.equippedFrame}`}>
            <span>{initial}</span>
          </div>
          <div className="commander-meta">
            <div className="commander-name-row">
              <span className="commander-name">{profile.commanderName}</span>
              <span className="rank-pill tabular">Lv.{profile.level}</span>
            </div>
            <div className="commander-title">{profile.equippedTitle}</div>
            <div className="xp-track" title={`${profile.xp} / ${profile.xpToNext} XP`}>
              <div className="xp-fill" style={{ width: `${xpPct}%` }} />
            </div>
          </div>
        </div>

        <div className="currency-cluster">
          <div className="hud-pill streak" title={`${profile.streakShields} Streak Shield(s)`}>
            <Flame size={13} />
            <span className="tabular">{profile.streakDays}d</span>
            {profile.streakShields > 0 && (
              <Shield size={11} style={{ color: "var(--accent-secondary)", marginLeft: 1 }} />
            )}
          </div>

          <button
            type="button"
            className="hud-pill gold"
            onClick={onOpenWarp}
            title="Gems"
            style={{ cursor: "pointer" }}
          >
            <Gem size={13} />
            <span className="tabular">{profile.shards}</span>
          </button>

          <button
            type="button"
            className="hud-pill cyan"
            onClick={onOpenWarp}
            title="Draw Tickets"
            style={{ cursor: "pointer" }}
          >
            <Ticket size={13} />
            <span className="tabular">{profile.warpTickets}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
