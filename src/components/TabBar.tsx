import { CalendarDays, CircleCheckBig, LayoutList, NotebookText, Plus } from "lucide-react";
import { motion } from "motion/react";
import { haptic } from "../lib/haptics";
import { TabId } from "../types/quests";

const TABS: { id: TabId; label: string; Icon: typeof CalendarDays }[] = [
  { id: "today", label: "Today", Icon: CircleCheckBig },
  { id: "upcoming", label: "Upcoming", Icon: CalendarDays },
  { id: "lists", label: "Lists", Icon: LayoutList },
  { id: "notes", label: "Notes", Icon: NotebookText },
];

/** Floating glass tab bar with a separate add button, like iOS 26. */
export function TabBar({ active, onSelect, onAdd, badge, hidden = false }: { hidden?: boolean; active: TabId; onSelect: (t: TabId) => void; onAdd: () => void; badge: number }) {
  return (
    <div className="dock" data-hidden={hidden} aria-hidden={hidden}>
      <nav className="tabbar" aria-label="Sections">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className="tab"
            aria-current={active === id ? "page" : undefined}
            onClick={() => {
              if (active !== id) haptic("selection");
              onSelect(id);
            }}
          >
            {active === id && <motion.span layoutId="tab-pill" className="tab__pill" transition={{ type: "spring", stiffness: 520, damping: 40 }} />}
            <Icon size={21} strokeWidth={active === id ? 2.4 : 2} />
            <span>{label}</span>
            {id === "today" && badge > 0 && <span className="tab__badge">{badge}</span>}
          </button>
        ))}
      </nav>
      <motion.button
        type="button"
        className="fab"
        aria-label="New task"
        whileTap={{ scale: 0.88 }}
        transition={{ type: "spring", stiffness: 600, damping: 28 }}
        onClick={() => {
          haptic("light");
          onAdd();
        }}
      >
        <Plus size={26} strokeWidth={2.6} />
      </motion.button>
    </div>
  );
}
