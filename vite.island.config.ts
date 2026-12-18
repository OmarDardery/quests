import { defineConfig } from "vite";

/** Builds the island engine (src/island/entry.ts) into the Android plugin's assets. */
export default defineConfig({
  build: {
    target: "es2020",
    outDir: "src-tauri/plugins/tauri-plugin-capsule/android/src/main/assets",
    emptyOutDir: false,
    copyPublicDir: false,
    minify: true,
    lib: { entry: "src/island/entry.ts", formats: ["iife"], name: "QuestsIslandBundle", fileName: () => "island-engine.js" },
  },
});
