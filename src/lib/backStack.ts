import { useEffect, useRef } from "react";

/**
 * Lets Android's back gesture close the top sheet or page. Each open layer pushes a history entry;
 * back pops it and closes the layer. Closing from the UI pops the entry quietly.
 */
type Layer = { id: number; close: () => void };
const stack: Layer[] = [];
let ignore = 0;
let seq = 0;

if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    if (ignore > 0) {
      ignore--;
      return;
    }
    stack.pop()?.close();
  });
}

export function useBackLayer(open: boolean, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    const id = ++seq;
    let byBack = false;
    stack.push({
      id,
      close: () => {
        byBack = true;
        closeRef.current();
      },
    });
    history.pushState({ layer: id }, "");
    return () => {
      const i = stack.findIndex((l) => l.id === id);
      if (i >= 0) stack.splice(i, 1);
      if (!byBack) {
        ignore++;
        history.back();
      }
    };
  }, [open]);
}
