import { CosmeticItem } from "../types/quests";

const item = (
  id: string, name: string, description: string, kind: CosmeticItem["kind"], rarity: number, value: string
): CosmeticItem => ({ id, name, description, kind, rarity, value });

export const COSMETIC_CATALOG: CosmeticItem[] = [
  item("theme-night-ops", "Night Ops", "Default field kit. Midnight steel with signal-orange accents.", "theme", 3, "night-ops"),
  item("theme-clean-light", "Daylight", "Bright briefing room. Crisp paper white with cobalt accents.", "theme", 3, "clean-light"),
  item("theme-slate-dark", "Midnight Slate", "Cool blue night shift for late sessions.", "theme", 4, "slate-dark"),
  item("theme-sage-forest", "Sage Recon", "Calm forest greens with emerald highlights.", "theme", 4, "sage-forest"),
  item("theme-sunset-coral", "Vice Sunset", "Neon dusk. Hot coral over deep violet.", "theme", 5, "sunset-coral"),
  item("theme-lavender-ink", "Indigo Heist", "Ultraviolet glow on ink-black.", "theme", 5, "lavender-ink"),
  item("title-starter", "Rookie", "Every legend starts somewhere.", "title", 3, "Rookie"),
  item("title-scholar", "Field Scholar", "For consistent study runs.", "title", 3, "Field Scholar"),
  item("title-tactician", "Time Tactician", "Disciplined focus operations.", "title", 4, "Time Tactician"),
  item("title-architect", "Architect", "Ships milestones on schedule.", "title", 4, "Architect"),
  item("title-slayer", "Deadline Slayer", "Relentless consistency.", "title", 5, "Deadline Slayer"),
  item("title-master", "Kingpin", "Apex title. Runs the whole city.", "title", 5, "Kingpin"),
  item("frame-standard", "Standard Issue", "Clean steel border.", "frame", 3, "frame-standard"),
  item("frame-cobalt", "Cobalt Edge", "Cold blue rim light.", "frame", 4, "frame-cobalt"),
  item("frame-amber", "Amber Trim", "Warm gold-tinted ring.", "frame", 4, "frame-amber"),
  item("frame-rose", "Neon Coral", "Hot coral glow ring.", "frame", 5, "frame-rose"),
  item("frame-prism", "Prism Crest", "Iridescent violet crest.", "frame", 5, "frame-prism"),
  item("item-gem-pack", "Gem Pack", "Instant +25 Gems.", "consumable", 3, "shards:25"),
  item("item-streak-shield", "Streak Shield", "Protects your streak on a missed day.", "consumable", 4, "shield:1"),
];

export const DEFAULT_THEME = "night-ops";
export const MAX_SHIELDS = 3;
