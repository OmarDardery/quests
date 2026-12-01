import { CalendarDays, CalendarRange, FolderKanban, Gift, UserCheck } from "lucide-react";
import { TabId } from "../types/quests";

interface BottomNavProps {
  activeTab: TabId;
  onSelect: (tab: TabId) => void;
  badges: Partial<Record<TabId, number>>;
}

const ITEMS: { id: TabId; label: string; icon: typeof CalendarDays }[] = [
  { id: "dailies", label: "Today", icon: CalendarDays },
  { id: "weeklies", label: "Weekly", icon: CalendarRange },
  { id: "campaigns", label: "Projects", icon: FolderKanban },
  { id: "warp", label: "Rewards", icon: Gift },
  { id: "commander", label: "Profile", icon: UserCheck },
];

export function BottomNav({ activeTab, onSelect, badges }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="Main Navigation">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const count = badges[item.id] ?? 0;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${isActive ? "active" : ""}`}
            onClick={() => onSelect(item.id)}
          >
            <Icon size={19} strokeWidth={isActive ? 2.4 : 1.9} />
            <span>{item.label}</span>
            {count > 0 && <span className="nav-badge tabular">{count > 9 ? "9+" : count}</span>}
          </button>
        );
      })}
    </nav>
  );
}
