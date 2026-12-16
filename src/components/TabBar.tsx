import { BookOpen, CalendarRange, Crosshair, ShoppingBag, User } from "lucide-react";
import { TabId } from "../types/quests";

const TABS: { id: TabId; label: string; Icon: typeof Crosshair }[] = [
  { id: "today", label: "Today", Icon: Crosshair },
  { id: "week", label: "Week", Icon: CalendarRange },
  { id: "story", label: "Story", Icon: BookOpen },
  { id: "shop", label: "Shop", Icon: ShoppingBag },
  { id: "profile", label: "Profile", Icon: User },
];

export function TabBar({ active, onSelect, badges }: { active: TabId; onSelect: (t: TabId) => void; badges: Partial<Record<TabId, number>> }) {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map(({ id, label, Icon }) => (
        <button key={id} type="button" className="tab" aria-current={active === id ? "page" : undefined} onClick={() => onSelect(id)}>
          <Icon size={21} strokeWidth={active === id ? 2.4 : 2} />
          {label}
          {(badges[id] ?? 0) > 0 && <span className="tab__badge">{badges[id]}</span>}
        </button>
      ))}
    </nav>
  );
}
