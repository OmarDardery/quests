/** Bundle entry for the Android island's JavaScript sandbox: exposes QuestsIsland.call(json) -> json. */
import { call } from "./engine";

const g = globalThis as unknown as Record<string, unknown>;
// The sandbox is bare V8: no structuredClone. State is plain JSON, so a JSON round-trip is exact.
if (typeof g.structuredClone !== "function") g.structuredClone = (v: unknown) => JSON.parse(JSON.stringify(v));
g.QuestsIsland = { call };
