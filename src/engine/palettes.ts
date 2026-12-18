/** Colour palettes. `quests` reproduces tokens.css exactly; `system` maps the phone's wallpaper colours (Android 12+). */

export type PaletteId = "quests" | "sage" | "plum" | "graphite" | "dusk" | "system";
export type Mode = "light" | "dark";

/** Material tonal palettes as Android reports them: tone (0, 10, 50, 100…900, 1000) → "#rrggbb". */
export interface SystemColors {
  accent1: Record<number, string>;
  accent2: Record<number, string>;
  neutral1: Record<number, string>;
  neutral2: Record<number, string>;
}

export interface IslandColors {
  panel: string;
  raised: string;
  text: string;
  muted: string;
  accent: string;
  success: string;
  late: string;
  /** Notification tint: the palette's light-mode accent. */
  tint: string;
}

export const PALETTES: { id: PaletteId; name: string }[] = [
  { id: "quests", name: "Quests" },
  { id: "sage", name: "Sage" },
  { id: "plum", name: "Plum" },
  { id: "graphite", name: "Graphite" },
  { id: "dusk", name: "Dusk" },
  { id: "system", name: "Wallpaper" },
];

interface Seed {
  page: string;
  surface: string;
  beige: string;
  panel: string;
  "on-panel": string;
  ink: string;
  muted: string;
  line: string;
  accent: string;
  "on-accent": string;
  "card-2": string;
  pill: string;
  sheet: string;
  /** Scrim colour; light uses ink at 0.42, dark this at 0.62. */
  scrim: string;
}

type Curated = Exclude<PaletteId, "system">;

const SEEDS: Record<Curated, Record<Mode, Seed>> = {
  quests: {
    light: { page: "#f7f2e8", surface: "#fffcf6", beige: "#eee5d3", panel: "#112940", "on-panel": "#f4eee1", ink: "#112940", muted: "#4b5a69", line: "#ded3be", accent: "#285dcb", "on-accent": "#fffcf6", "card-2": "#f2ebdd", pill: "#fffcf6", sheet: "#f7f2e8", scrim: "#112940" },
    dark: { page: "#0b1724", surface: "#112940", beige: "#1b3350", panel: "#1b3350", "on-panel": "#f4eee1", ink: "#f4eee1", muted: "#d3c8b2", line: "#263f57", accent: "#8eb8ff", "on-accent": "#0b1724", "card-2": "#1b3350", pill: "#2e4a6b", sheet: "#0f2236", scrim: "#040a12" },
  },
  sage: {
    light: { page: "#f3f4ee", surface: "#fbfcf8", beige: "#e5e8dc", panel: "#1f3a2e", "on-panel": "#eef2e8", ink: "#1c2e25", muted: "#4c5d53", line: "#d4dacb", accent: "#2f6b4a", "on-accent": "#fbfcf8", "card-2": "#ebeee3", pill: "#fbfcf8", sheet: "#f3f4ee", scrim: "#1c2e25" },
    dark: { page: "#0e1712", surface: "#16261e", beige: "#20352a", panel: "#20352a", "on-panel": "#eef2e8", ink: "#eef2e8", muted: "#c3cfc4", line: "#2b4235", accent: "#8fd1a8", "on-accent": "#0e1712", "card-2": "#20352a", pill: "#2d4a3a", sheet: "#12201a", scrim: "#040a07" },
  },
  plum: {
    light: { page: "#f6f1f3", surface: "#fffbfc", beige: "#ebe0e5", panel: "#3a1f3a", "on-panel": "#f6ecf2", ink: "#2e1830", muted: "#5e4a5c", line: "#ddcfd6", accent: "#8a3f8f", "on-accent": "#fffbfc", "card-2": "#f0e7eb", pill: "#fffbfc", sheet: "#f6f1f3", scrim: "#2e1830" },
    dark: { page: "#160d17", surface: "#261729", beige: "#352238", panel: "#352238", "on-panel": "#f6ecf2", ink: "#f6ecf2", muted: "#d8c5d4", line: "#43304a", accent: "#e3a6e6", "on-accent": "#160d17", "card-2": "#352238", pill: "#4a3150", sheet: "#1d1220", scrim: "#0a050b" },
  },
  graphite: {
    light: { page: "#f4f4f5", surface: "#ffffff", beige: "#e6e6e8", panel: "#1c1d21", "on-panel": "#f2f2f3", ink: "#18191c", muted: "#55585f", line: "#d9dadd", accent: "#c2410c", "on-accent": "#ffffff", "card-2": "#eeeef0", pill: "#ffffff", sheet: "#f4f4f5", scrim: "#18191c" },
    dark: { page: "#0f1012", surface: "#1a1b1f", beige: "#25272c", panel: "#25272c", "on-panel": "#f2f2f3", ink: "#f2f2f3", muted: "#b9bcc3", line: "#2f3137", accent: "#ff9b6a", "on-accent": "#0f1012", "card-2": "#25272c", pill: "#33363c", sheet: "#141518", scrim: "#050506" },
  },
  dusk: {
    light: { page: "#f5f1ec", surface: "#fffaf5", beige: "#ece2d6", panel: "#2a2148", "on-panel": "#f3ecf8", ink: "#241d3d", muted: "#5a5470", line: "#ddd3c8", accent: "#a8432a", "on-accent": "#fffaf5", "card-2": "#f1e9df", pill: "#fffaf5", sheet: "#f5f1ec", scrim: "#241d3d" },
    dark: { page: "#120f1f", surface: "#1d1832", beige: "#2a2346", panel: "#2a2346", "on-panel": "#f3ecf8", ink: "#f3ecf8", muted: "#cfc6dc", line: "#352d52", accent: "#ffad8a", "on-accent": "#120f1f", "card-2": "#2a2346", pill: "#3b3260", sheet: "#171329", scrim: "#06050b" },
  },
};

const SUCCESS = "#8fd18f";
const LATE = "#ffa494";

const ISLANDS: Record<Curated, Omit<IslandColors, "tint">> = {
  quests: { panel: "#112940", raised: "#1b3350", text: "#f4eee1", muted: "#d3c8b2", accent: "#8eb8ff", success: SUCCESS, late: LATE },
  sage: { panel: "#1f3a2e", raised: "#2a4a3b", text: "#eef2e8", muted: "#c3cfc4", accent: "#8fd1a8", success: "#b6e39a", late: LATE },
  plum: { panel: "#3a1f3a", raised: "#4a2c4b", text: "#f6ecf2", muted: "#d8c5d4", accent: "#e3a6e6", success: SUCCESS, late: LATE },
  graphite: { panel: "#1c1d21", raised: "#2a2c31", text: "#f2f2f3", muted: "#b9bcc3", accent: "#ff9b6a", success: SUCCESS, late: LATE },
  dusk: { panel: "#2a2148", raised: "#3a3060", text: "#f3ecf8", muted: "#cfc6dc", accent: "#ffad8a", success: SUCCESS, late: LATE },
};

const HEX = /^#[0-9a-f]{6}$/i;

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(hex: string, a: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.x contrast ratio of two "#rrggbb" colours. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function expand(s: Seed, mode: Mode): Record<string, string> {
  const dark = mode === "dark";
  return {
    page: s.page,
    surface: s.surface,
    beige: s.beige,
    panel: s.panel,
    "on-panel": s["on-panel"],
    ink: s.ink,
    muted: s.muted,
    line: s.line,
    accent: s.accent,
    "on-accent": s["on-accent"],
    "card-2": s["card-2"],
    fill: rgba(s.ink, dark ? 0.08 : 0.07),
    "fill-2": rgba(s.ink, dark ? 0.18 : 0.16),
    "label-2": rgba(s.ink, dark ? 0.64 : 0.62),
    "label-3": rgba(s.ink, 0.32),
    sep: rgba(s.ink, dark ? 0.12 : 0.13),
    material: rgba(s.surface, 0.78),
    "material-border": rgba(s.ink, 0.08),
    scrim: rgba(s.scrim, dark ? 0.62 : 0.42),
    pill: s.pill,
    sheet: s.sheet,
  };
}

function systemSeed(c: SystemColors, mode: Mode): Seed {
  const { accent1: a, neutral1: n, neutral2: v } = c;
  return mode === "light"
    ? { page: n[10], surface: n[0], beige: v[100], panel: n[900], "on-panel": n[50], ink: n[900], muted: v[700], line: v[200], accent: a[600], "on-accent": a[0], "card-2": v[50], pill: n[0], sheet: n[10], scrim: n[900] }
    : { page: n[900], surface: n[800], beige: v[700], panel: v[700], "on-panel": n[50], ink: n[50], muted: v[200], line: n[700], accent: a[200], "on-accent": a[900], "card-2": v[800], pill: v[700], sheet: n[900], scrim: n[1000] };
}

function systemIsland(c: SystemColors): IslandColors {
  return { panel: c.neutral1[900], raised: c.neutral1[800], text: c.neutral1[50], muted: c.neutral2[200], accent: c.accent1[200], success: SUCCESS, late: LATE, tint: c.accent1[600] };
}

const valid = (o: object) => Object.values(o).every((v) => typeof v === "string" && HEX.test(v));

function readable(s: Seed): boolean {
  return valid(s) && contrast(s.ink, s.page) >= 4.5 && contrast(s.ink, s.surface) >= 4.5 && contrast(s["on-accent"], s.accent) >= 4.5 && contrast(s["on-panel"], s.panel) >= 4.5;
}

function islandReadable(i: IslandColors): boolean {
  return valid(i) && contrast(i.text, i.panel) >= 4.5 && contrast(i.accent, i.panel) >= 3;
}

/** CSS variable values (names without `--`) for a palette and mode. `system` falls back to `quests` if unreadable. */
export function paletteTokens(id: PaletteId, mode: Mode, system?: SystemColors | null): Record<string, string> {
  if (id === "system") {
    const s = system ? systemSeed(system, mode) : null;
    return s && readable(s) ? expand(s, mode) : expand(SEEDS.quests[mode], mode);
  }
  return expand((SEEDS[id] ?? SEEDS.quests)[mode], mode);
}

/** Island colours (always dark-surfaced). `system` falls back to `quests` if unreadable. */
export function islandColors(id: PaletteId, system?: SystemColors | null): IslandColors {
  if (id === "system") {
    const i = system ? systemIsland(system) : null;
    return i && islandReadable(i) ? i : curatedIsland("quests");
  }
  return curatedIsland(SEEDS[id] ? id : "quests");
}

function curatedIsland(id: Curated): IslandColors {
  return { ...ISLANDS[id], tint: SEEDS[id].light.accent };
}
