import { describe, expect, it } from "vitest";
import { createBackStack } from "./backStack";

/** A browser-like history: go() moves later and fires popstate, like the real one. */
function fakeHistory() {
  const entries: unknown[] = [null];
  let index = 0;
  const tasks: (() => void)[] = [];
  const gos: number[] = [];
  let onPop: () => void = () => {};
  return {
    entries,
    get index() {
      return index;
    },
    get state() {
      return entries[index];
    },
    listen: (f: () => void) => (onPop = f),
    pushState: (s: unknown) => {
      entries.splice(index + 1, entries.length, s);
      index++;
    },
    replaceState: (s: unknown) => void (entries[index] = s),
    gos,
    go: (n: number) => {
      gos.push(n);
      tasks.push(() => {
        index = Math.max(0, index + n);
        onPop();
      });
    },
    run: async () => {
      await Promise.resolve();
      while (tasks.length) tasks.shift()!();
    },
  };
}

describe("back stack", () => {
  it("swapping one layer for another in the same tick keeps one entry", async () => {
    const h = fakeHistory();
    const bs = createBackStack(h, (f) => queueMicrotask(f));
    h.listen(bs.onPop);
    let closedB = 0;
    const a = bs.open(() => {});
    await h.run();
    a(); // quick add closes from the UI…
    const b = bs.open(() => closedB++); // …and the editor opens in the same commit
    await h.run();
    // Browsers drop or reorder a back() racing a pushState, so a swap must not traverse at all.
    expect(h.gos).toEqual([]);
    expect(h.index).toBe(1);
    b(); // editor closes from the UI
    await h.run();
    expect(h.index).toBe(0);
    expect(closedB).toBe(0);
  });

  it("back closes the top layer only", async () => {
    const h = fakeHistory();
    const bs = createBackStack(h, (f) => queueMicrotask(f));
    h.listen(bs.onPop);
    const closed: string[] = [];
    bs.open(() => closed.push("a"));
    bs.open(() => closed.push("b"));
    h.go(-1);
    await h.run();
    expect(closed).toEqual(["b"]);
    expect(h.index).toBe(1);
  });
});
