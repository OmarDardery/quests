import { describe, expect, it } from "vitest";
import { contrast, islandColors, paletteTokens, PALETTES, SystemColors } from "./palettes";

const tones = (hex: string[]) => Object.fromEntries([0, 10, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000].map((t, i) => [t, hex[i]]));

/** A blue wallpaper, as Android 12+ reports it. */
const BLUE: SystemColors = {
  accent1: tones(["#ffffff", "#fbfcff", "#e9f0ff", "#d6e3ff", "#a9c7ff", "#7cacfe", "#5c91e1", "#3f77c5", "#1f5ea9", "#004689", "#003061", "#001b3d", "#000000"]),
  accent2: tones(["#ffffff", "#fbfcff", "#ecf0ff", "#dae2f9", "#bec6dc", "#a3abc0", "#8891a5", "#6e778a", "#565e71", "#3e4759", "#283141", "#131c2b", "#000000"]),
  neutral1: tones(["#ffffff", "#fdfbff", "#f1f0f4", "#e3e2e6", "#c7c6ca", "#ababaf", "#919094", "#77777a", "#5e5e62", "#46474a", "#2f3033", "#1b1b1f", "#000000"]),
  neutral2: tones(["#ffffff", "#fcfbff", "#eff0fa", "#e1e2ec", "#c4c6d0", "#a9abb4", "#8e9099", "#74777f", "#5b5e66", "#44474e", "#2e3038", "#191c20", "#000000"]),
};

describe("contrast", () => {
  it("matches the WCAG ratios", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#285dcb", "#285dcb")).toBeCloseTo(1, 5);
  });
});

describe("palettes", () => {
  it("quests reproduces the current tokens", () => {
    expect(paletteTokens("quests", "light")).toMatchObject({ page: "#f7f2e8", surface: "#fffcf6", ink: "#112940", accent: "#285dcb", "card-2": "#f2ebdd", fill: "rgba(17, 41, 64, 0.07)", sheet: "#f7f2e8" });
    expect(paletteTokens("quests", "dark")).toMatchObject({ page: "#0b1724", accent: "#8eb8ff", pill: "#2e4a6b", scrim: "rgba(4, 10, 18, 0.62)", "label-2": "rgba(244, 238, 225, 0.64)" });
    expect(islandColors("quests")).toEqual({ panel: "#112940", raised: "#1b3350", text: "#f4eee1", muted: "#d3c8b2", accent: "#8eb8ff", success: "#8fd18f", late: "#ffa494", tint: "#285dcb" });
  });

  it("every palette is readable", () => {
    for (const { id } of PALETTES.filter((p) => p.id !== "system")) {
      for (const mode of ["light", "dark"] as const) {
        const t = paletteTokens(id, mode);
        expect(contrast(t.ink, t.page), `${id} ${mode} ink/page`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.ink, t.surface), `${id} ${mode} ink/surface`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t["on-accent"], t.accent), `${id} ${mode} on-accent`).toBeGreaterThanOrEqual(4.5);
      }
      const i = islandColors(id);
      expect(contrast(i.text, i.panel), `${id} island text`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(i.accent, i.panel), `${id} island accent`).toBeGreaterThanOrEqual(3);
    }
  });

  it("system palette maps wallpaper tones", () => {
    const light = paletteTokens("system", "light", BLUE);
    expect(light.accent).toBe("#1f5ea9");
    expect(light.page).toBe("#fdfbff");
    expect(paletteTokens("system", "dark", BLUE).page).toBe("#1b1b1f");
    expect(islandColors("system", BLUE).accent).toBe("#a9c7ff");
  });

  it("system palette falls back when contrast fails", () => {
    const flat: SystemColors = { ...BLUE, accent1: { ...BLUE.accent1, 600: BLUE.neutral1[10], 0: BLUE.neutral1[10] } };
    expect(paletteTokens("system", "light", flat)).toEqual(paletteTokens("quests", "light"));
  });

  it("system without colours is quests", () => {
    expect(paletteTokens("system", "dark", null)).toEqual(paletteTokens("quests", "dark"));
    expect(islandColors("system", null)).toEqual(islandColors("quests"));
  });

  it("reads native tone maps with string keys", () => {
    const native = JSON.parse(JSON.stringify(BLUE)) as SystemColors;
    expect(Object.keys(native.accent1)[0]).toBe("0");
    expect(paletteTokens("system", "light", native)).toEqual(paletteTokens("system", "light", BLUE));
    expect(paletteTokens("system", "light", native).accent).toBe("#1f5ea9");
  });

  it("lists the palettes in order", () => {
    expect(PALETTES.map((p) => p.id)).toEqual(["quests", "sage", "plum", "graphite", "dusk", "system"]);
  });
});
