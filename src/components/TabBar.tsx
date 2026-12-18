import { CalendarDays, CircleCheck, FolderKanban, Settings } from "lucide-react";
import { TabId } from "../types/quests";

const TABS: { id: TabId; label: string; Icon: typeof CircleCheck }[] = [
  { id: "today", label: "Today", Icon: CircleCheck },
  { id: "upcoming", label: "Upcoming", Icon: CalendarDays },
  { id: "projects", label: "Projects", Icon: FolderKanban },
  { id: "settings", label: "Settings", Icon: Settings },
];

export function TabBar({ active, onSelect, badges }: { active: TabId; onSelect: (t: TabId) => void; badges: Partial<Record<TabId, number>> }) {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map(({ id, label, Icon }) => (
        <button key={id} type="button" className="tab" aria-current={active === id ? "page" : undefined} onClick={() => onSelect(id)}>
          <Icon size={21} strokeWidth={active === id ? 2.2 : 1.75} />
          <span>{label}</span>
          {(badges[id] ?? 0) > 0 && <span className="tab__badge num">{badges[id]}</span>}
        </button>
      ))}
    </nav>
  );
}
