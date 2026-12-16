import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActionResult, applyRollover, bootState, COSMETIC_CATALOG, createInitialState, dailyProgress, StarterPack } from "../engine";
import { buildSchedule } from "../engine/notifications";
import { capsuleApi } from "../lib/bridge";
import { feedback } from "../lib/feedback";
import { loadRaw, saveRaw } from "../lib/persist";
import { AppState, CapsuleStatus, RewardBundle } from "../types/quests";

export type Overlay =
  | { kind: "mission"; rewards: RewardBundle; bounty: boolean }
  | { kind: "day"; streak: number }
  | { kind: "chest"; rewards: RewardBundle; tier: number }
  | { kind: "reward"; rewards: RewardBundle }
  | { kind: "levelup"; level: number };

export interface ActOptions {
  /** How to present the result's rewards when the action raised no mission event. */
  present?: "chest" | "reward" | "none";
  chestTier?: number;
  toast?: string;
}

interface Undo {
  prev: AppState;
  label: string;
  expiresAt: number;
}

const UNDO_MS = 5000;

export function useGame() {
  const [state, setState] = useState<AppState | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [bootError, setBootError] = useState<{ message: string; raw: string | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());
  const [capsuleStatus, setCapsuleStatus] = useState<CapsuleStatus | null>(null);
  const [overlays, setOverlays] = useState<Overlay[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const stateRef = useRef<AppState | null>(null);
  const saveChain = useRef<Promise<void>>(Promise.resolve());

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
          const booted = bootState(raw, new Date());
          if (booted) commit(booted);
          else setNeedsOnboarding(true);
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

  useEffect(() => {
    const id = window.setInterval(tick, 30_000);
    const onVis = () => {
      if (document.visibilityState === "visible") {
        tick();
        void capsuleApi.getStatus().then(setCapsuleStatus).catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [tick]);

  // Theme
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", state?.profile.equippedTheme ?? "night-ops");
  }, [state?.profile.equippedTheme]);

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
      void capsuleApi.syncSchedule(buildSchedule(state, new Date())).catch(() => {});
    }, 500);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scheduleKey, capsuleStatus?.supported]);

  const settings = state?.settings;

  const act = useCallback(
    <R extends ActionResult>(fn: (s: AppState, now: Date) => R, opts: ActOptions = {}): R | null => {
      const cur = stateRef.current;
      if (!cur) return null;
      let result: R;
      try {
        result = fn(cur, new Date());
      } catch (err) {
        setToast(err instanceof Error ? err.message : String(err));
        feedback.haptic("error", cur.settings);
        return null;
      }
      commit(result.state);

      const queue: Overlay[] = [];
      const ev = result.events;
      if (ev.includes("mission-passed") && result.rewards) {
        queue.push({ kind: "mission", rewards: result.rewards, bounty: result.rewards.title === "Bounty Collected" });
        setUndo({ prev: cur, label: result.rewards.claimedLabels[0] ?? "Mission", expiresAt: Date.now() + UNDO_MS });
        feedback.haptic("success", result.state.settings);
        feedback.sound("pass", result.state.settings);
      } else if (result.rewards && opts.present === "chest") {
        queue.push({ kind: "chest", rewards: result.rewards, tier: opts.chestTier ?? 1 });
        feedback.haptic("heavy", result.state.settings);
        feedback.sound("chest", result.state.settings);
      } else if (result.rewards && opts.present === "reward") {
        queue.push({ kind: "reward", rewards: result.rewards });
        feedback.haptic("success", result.state.settings);
      } else if (!ev.length) {
        feedback.haptic("light", result.state.settings);
      }
      if (ev.includes("day-cleared")) {
        queue.push({ kind: "day", streak: result.state.profile.streakDays + 1 });
        feedback.sound("clear", result.state.settings);
      }
      if (ev.includes("level-up")) queue.push({ kind: "levelup", level: result.state.profile.level });
      if (queue.length) setOverlays((o) => [...o, ...queue]);
      if (opts.toast) setToast(opts.toast);
      return result;
    },
    [commit]
  );

  const undoLast = useCallback(() => {
    if (!undo) return;
    commit(undo.prev);
    setUndo(null);
    setOverlays([]);
    setToast("Undone");
  }, [undo, commit]);

  const finishOnboarding = useCallback(
    (name: string, pack: StarterPack) => {
      const s = createInitialState(new Date(), pack, name);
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
    catalog: COSMETIC_CATALOG,
    capsuleStatus,
    setCapsuleStatus,
    overlays,
    dismissOverlay: () => setOverlays((o) => o.slice(1)),
    toast,
    setToast,
    undo,
    undoLast,
    act,
    finishOnboarding,
    replaceState,
    settings,
  };
}

export type Game = ReturnType<typeof useGame>;
