import {
  BookOpen, Briefcase, Car, Dumbbell, Heart, Home, Leaf, List, LucideIcon, Music, PawPrint, Plane, Repeat,
  ShoppingCart, Sparkles, User, Wallet,
} from "lucide-react";
import { LIST_COLORS } from "../engine/seed";
import { ListIcon, TaskList } from "../types/quests";

export const LIST_ICONS: Record<ListIcon, LucideIcon> = {
  list: List, home: Home, repeat: Repeat, book: BookOpen, briefcase: Briefcase, user: User, cart: ShoppingCart,
  dumbbell: Dumbbell, heart: Heart, sparkles: Sparkles, leaf: Leaf, car: Car, paw: PawPrint, music: Music,
  plane: Plane, wallet: Wallet,
};

/** A filled circle in the list's colour with its icon, like Reminders' list badges. */
export function ListBadge({ list, size = 30 }: { list: Pick<TaskList, "color" | "icon"> | null; size?: number }) {
  const Icon = list ? LIST_ICONS[list.icon] : List;
  const bg = list ? LIST_COLORS[list.color] : "var(--gray)";
  return (
    <span className="badge" style={{ width: size, height: size, background: bg }} aria-hidden>
      <Icon size={Math.round(size * 0.55)} strokeWidth={2.4} color="#fff" />
    </span>
  );
}
