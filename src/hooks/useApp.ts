import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActionResult, applyRollover, bootState, createInitialState, cycleDay as cycleDayOf, dailyProgress, StarterList } from "../engine";
import { buildSchedule } from "../engine/notifications";
import { paletteTokens } from "../engine/palettes";
import { mergeDrained } from "../engine/islandSync";
import { capsuleApi } from "../lib/bridge";
import { configureFeedback, doneSound, haptic } from "../lib/haptics";
import { loadRaw, saveRaw } from "../lib/persist";
import { AppState, CapsuleStatus, ThemeChoice } from "../types/quests";

interface Undo {
  prev: AppState;
  label: string;
  expiresAt: number;
}

const UNDO_MS = 5000;

function useSystemDark(): boolean {
  const query = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  const [dark, setDark] = useState(() => query?.matches ?? false);
  useEffect(() => {
    if (!query) return;
    const on = (e: MediaQueryListEvent) => setDark(e.matches);
    query.addEventListener("change", on);
    return () => query.removeEventListener("change", on);
  }, [query]);
  return dark;
}

export function useApp() {
  const [state, setState] = useState<AppState | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [bootError, setBootError] = useState<{ message: string; raw: string | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());
  const [capsuleStatus, setCapsuleStatus] = useState<CapsuleStatus | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const stateRef = useRef<AppState | null>(null);
  const capsuleStatusRef = useRef<CapsuleStatus | null>(null);
  const saveChain = useRef<Promise<void>>(Promise.resolve());
  const systemDark = useSystemDark();
  capsuleStatusRef.current = capsuleStatus;

  const commit = useCallback((next: AppState) => {
    stateRef.current = next;
    setState(next);
    const json = JSON.stringify(next);
    saveChain.current = saveChain.current
      .then(() => saveRaw(json))
      .catch((err) => setToast(`Couldn't save: ${String(err)}`));
  }, []);

  // Boot
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [raw, cap] = await Promise.all([loadRaw(), capsuleApi.getStatus().catch(() => null)]);
        if (cancelled) return;
        setCapsuleStatus(cap);
        try {
          let booted = bootState(raw, new Date());
          if (booted) {
            const drained = await capsuleApi.drainQueue().catch(() => ({ actions: [], state: null }));
            booted = mergeDrained(booted, new Date(), drained) ?? booted;
            commit(booted);
          } else setNeedsOnboarding(true);
        } catch (err) {
          // Never fall through to onboarding: it would overwrite the unreadable save.
          setBootError({ message: err instanceof Error ? err.message : String(err), raw });
        }
      } catch (err) {
        setBootError({ message: err instanceof Error ? err.message : String(err), raw: null });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [commit]);

  // Clock + rollover: every 30s and whenever the app returns to the foreground.
  const tick = useCallback(() => {
    const t = new Date();
    setNow(t);
    const cur = stateRef.current;
    if (!cur) return;
    const next = structuredClone(cur);
    if (applyRollover(next, t)) commit(next);
  }, [commit]);

  /** Take back what was done in the island and from notification buttons while the app wasn't looking. */
  const drain = useCallback(async () => {
    const cur = stateRef.current;
    if (!cur) return;
    const drained = await capsuleApi.drainQueue().catch(() => ({ actions: [], state: null }));
    const next = mergeDrained(stateRef.current ?? cur, new Date(), drained);
    if (next) commit(next);
  }, [commit]);

  useEffect(() => {
    let off: (() => void) | undefined;
    void capsuleApi.onQueueChanged(() => void drain()).then((f) => (off = f));
    return () => off?.();
  }, [drain]);

  const refreshCapsuleStatus = useCallback(async () => {
    const s = await capsuleApi.getStatus().catch(() => null);
    if (s) setCapsuleStatus(s);
    return s;
  }, []);

  useEffect(() => {
    const id = window.setInterval(tick, 30_000);
    const onVis = () => {
      // Leaving the app: hand the island the latest state now, not after the debounce.
      if (document.visibilityState === "hidden" && stateRef.current && capsuleStatusRef.current?.supported) {
        void capsuleApi.syncSchedule({ ...buildSchedule(stateRef.current, new Date()), state: stateRef.current }).catch(() => {});
      }
      if (document.visibilityState === "visible") {
        tick();
        void drain();
        void refreshCapsuleStatus();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [tick, refreshCapsuleStatus, drain]);

  useEffect(() => {
    if (state) configureFeedback({ haptics: state.settings.hapticsEnabled, sounds: state.settings.soundsEnabled });
  }, [state?.settings.hapticsEnabled, state?.settings.soundsEnabled]); // eslint-disable-line react-hooks/exhaustive-deps

  // Theme: light, dark, or follow the system.
  const themeChoice: ThemeChoice = state?.settings.theme ?? "system";
  const theme = themeChoice === "system" ? (systemDark ? "dark" : "light") : themeChoice;
  const palette = state?.settings.palette ?? "quests";
  const systemColors = state?.settings.systemColors ?? null;
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", theme);
    const tokens = paletteTokens(palette, theme, systemColors);
    for (const [k, v] of Object.entries(tokens)) root.style.setProperty(`--${k}`, v);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", tokens.page);
  }, [theme, palette, systemColors]);

  // Keep the wallpaper colours the phone reports, so the island can use them with the app closed.
  const reportedColors = capsuleStatus?.systemColors;
  useEffect(() => {
    const cur = stateRef.current;
    if (!cur || !reportedColors || JSON.stringify(reportedColors) === JSON.stringify(cur.settings.systemColors)) return;
    commit({ ...cur, settings: { ...cur.settings, systemColors: reportedColors } });
  }, [reportedColors, state !== null, commit]); // eslint-disable-line react-hooks/exhaustive-deps

  // Toast auto-hide
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Undo expiry
  useEffect(() => {
    if (!undo) return;
    const id = window.setTimeout(() => setUndo(null), Math.max(0, undo.expiresAt - Date.now()));
    return () => window.clearTimeout(id);
  }, [undo]);

  // Push the notification schedule to the native side (debounced).
  const scheduleKey = state ? `${JSON.stringify(state)}|${Math.floor(now.getTime() / 60_000)}` : "";
  useEffect(() => {
    if (!state || !capsuleStatus?.supported) return;
    const id = window.setTimeout(() => {
      void capsuleApi.syncSchedule({ ...buildSchedule(state, new Date()), state }).catch(() => {});
    }, 500);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scheduleKey, capsuleStatus?.supported]);

  /** Runs an engine action. `undoLabel` offers a 5-second undo for it. */
  const act = useCallback(
    (fn: (s: AppState, now: Date) => ActionResult, opts: { toast?: string; undoLabel?: string } = {}): ActionResult | null => {
      const cur = stateRef.current;
      if (!cur) return null;
      let result: ActionResult;
      try {
        result = fn(cur, new Date());
      } catch (err) {
        setToast(err instanceof Error ? err.message : String(err));
        haptic("error");
        return null;
      }
      commit(result.state);
      if (result.events.includes("day-cleared")) {
        haptic("success");
        doneSound(true);
        setToast("All done for today");
      } else if (result.events.includes("done")) {
        haptic("success");
        doneSound();
      }
      if (opts.undoLabel) setUndo({ prev: cur, label: opts.undoLabel, expiresAt: Date.now() + UNDO_MS });
      if (opts.toast) setToast(opts.toast);
      return result;
    },
    [commit]
  );

  const undoLast = useCallback(() => {
    if (!undo) return;
    commit(undo.prev);
    setUndo(null);
  }, [undo, commit]);

  const finishOnboarding = useCallback(
    (starters: StarterList[], examples: boolean) => {
      const s = createInitialState(new Date(), starters, examples);
      s.settings.onboarded = true;
      commit(s);
      setNeedsOnboarding(false);
    },
    [commit]
  );

  const replaceState = useCallback(
    (raw: string) => {
      try {
        const s = bootState(raw, new Date());
        if (!s) throw new Error("Backup is empty");
        commit(s);
        setToast("Backup restored");
      } catch (err) {
        setToast(err instanceof Error ? err.message : String(err));
      }
    },
    [commit]
  );

  const today = state ? actionsToday(state, now) : "";
  const progress = useMemo(() => (state ? dailyProgress(state, now) : null), [state, now]);

  return {
    state,
    now,
    loading,
    needsOnboarding,
    bootError,
    startOver: () => {
      setBootError(null);
      setNeedsOnboarding(true);
    },
    progress,
    today,
    theme,
    capsuleStatus,
    setCapsuleStatus,
    refreshCapsuleStatus,
    toast,
    setToast,
    undo,
    undoLast,
    act,
    finishOnboarding,
    replaceState,
  };
}

export type AppModel = ReturnType<typeof useApp>;

function actionsToday(state: AppState, now: Date) {
  return cycleDayOf(now, state.settings.dailyResetHour);
}
