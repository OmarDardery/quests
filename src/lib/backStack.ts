import { useEffect, useRef } from "react";

/**
 * Lets Android's back gesture close the top sheet or page. Each open layer has a history entry;
 * back pops it and closes the layer. Closing from the UI drops the entry quietly.
 */
type Hist = { pushState(s: unknown, t: string): void; replaceState(s: unknown, t: string): void; go(n: number): void };

export function createBackStack(h: Hist, defer: (f: () => void) => void) {
  const stack: { id: number; close: () => void }[] = [];
  let ignore = 0;
  let seq = 0;
  // Entries dropped from the UI, popped together after the current commit. A layer opened
  // meanwhile takes one over instead: a back() racing a pushState is lost in real browsers.
  let pending = 0;
  const flush = () => {
    if (pending > 0) {
      ignore++;
      h.go(-pending);
    }
    pending = 0;
  };
  return {
    onPop() {
      if (ignore > 0) return void ignore--;
      stack.pop()?.close();
    },
    /** Adds a layer; returns the function that removes it when it closes from the UI. */
    open(close: () => void): () => void {
      const id = ++seq;
      let gone = false;
      stack.push({ id, close: () => ((gone = true), close()) });
      if (pending > 0) {
        pending--;
        h.replaceState({ layer: id }, "");
      } else h.pushState({ layer: id }, "");
      return () => {
        const i = stack.findIndex((l) => l.id === id);
        if (i >= 0) stack.splice(i, 1);
        if (gone) return;
        if (pending++ === 0) defer(flush);
      };
    },
  };
}

const backStack = typeof window !== "undefined" ? createBackStack(window.history, (f) => queueMicrotask(f)) : null;
if (backStack) window.addEventListener("popstate", backStack.onPop);

export function useBackLayer(open: boolean, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open || !backStack) return;
    return backStack.open(() => closeRef.current());
  }, [open]);
}
