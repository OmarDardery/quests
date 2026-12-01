import { useCallback, useEffect, useRef, useState } from "react";
import { capsuleApi } from "../lib/bridge";
import { FocusSession, Quest } from "../types/quests";

interface UseFocusOptions {
  focusCapsuleEnabled: boolean;
  onFocusComplete: (questId: string | null, minutes: number) => Promise<unknown>;
}

export function useFocusSession({ focusCapsuleEnabled, onFocusComplete }: UseFocusOptions) {
  const [session, setSession] = useState<FocusSession | null>(null);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const completionGuard = useRef(false);

  const finishSession = useCallback(
    async (active: FocusSession) => {
      if (completionGuard.current) return;
      completionGuard.current = true;
      const elapsedMinutes = Math.max(
        1,
        Math.round((active.totalSeconds - active.remainingSeconds) / 60) ||
          Math.round(active.totalSeconds / 60)
      );
      setSession(null);
      setOverlayOpen(false);
      await capsuleApi.stopFocusCapsule();
      await onFocusComplete(active.questId, elapsedMinutes);
      completionGuard.current = false;
    },
    [onFocusComplete]
  );

  // Local 1-second timer for desktop/web and UI smoothness
  useEffect(() => {
    if (!session || session.isPaused) return;
    const id = window.setInterval(() => {
      setSession((prev) => {
        if (!prev || prev.isPaused) return prev;
        if (prev.remainingSeconds <= 1) {
          void finishSession({ ...prev, remainingSeconds: 0 });
          return null;
        }
        return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [session?.isPaused, session !== null, finishSession]);

  // Listen to native Android capsule action buttons (Pause / Resume / Complete / Stop)
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    void capsuleApi
      .onCapsuleAction((evt) => {
        if (evt.action === "tick") {
          setSession((prev) =>
            prev ? { ...prev, remainingSeconds: evt.remainingSeconds } : prev
          );
        } else if (evt.action === "pause") {
          setSession((prev) => (prev ? { ...prev, isPaused: true } : prev));
        } else if (evt.action === "resume") {
          setSession((prev) => (prev ? { ...prev, isPaused: false } : prev));
        } else if (evt.action === "stop") {
          setSession(null);
          setOverlayOpen(false);
        } else if (evt.action === "complete") {
          setSession((prev) => {
            if (prev) void finishSession({ ...prev, remainingSeconds: evt.remainingSeconds });
            return null;
          });
        }
      })
      .then((fn) => {
        unlisten = fn;
      });
    return () => {
      if (unlisten) unlisten();
    };
  }, [finishSession]);

  const startFocus = useCallback(
    async (quest: Quest | null, customMinutes?: number) => {
      const mins = Math.max(1, customMinutes ?? quest?.focusMinutes ?? 25);
      const totalSeconds = mins * 60;
      const completedSteps = quest?.subObjectives.filter((s) => s.completed).length ?? 0;
      const totalSteps = quest?.subObjectives.length ?? 0;

      const next: FocusSession = {
        questId: quest?.id ?? null,
        title: quest?.title ?? "Focus Timer",
        subtitle: quest ? quest.realm.toUpperCase() : "DEEP WORK",
        totalSeconds,
        remainingSeconds: totalSeconds,
        isPaused: false,
        completedSteps,
        totalSteps,
      };
      completionGuard.current = false;
      setSession(next);
      setOverlayOpen(true);

      if (focusCapsuleEnabled) {
        await capsuleApi.startFocusCapsule({
          questId: next.questId ?? "free-focus",
          title: next.title,
          subtitle: next.subtitle,
          totalSeconds: next.totalSeconds,
          remainingSeconds: next.remainingSeconds,
          completedSteps: next.completedSteps,
          totalSteps: next.totalSteps,
        });
      }
    },
    [focusCapsuleEnabled]
  );

  const togglePause = useCallback(async () => {
    setSession((prev) => {
      if (!prev) return null;
      const nextPaused = !prev.isPaused;
      if (focusCapsuleEnabled) {
        if (nextPaused) void capsuleApi.pauseFocusCapsule();
        else void capsuleApi.resumeFocusCapsule();
      }
      return { ...prev, isPaused: nextPaused };
    });
  }, [focusCapsuleEnabled]);

  const stopFocus = useCallback(async () => {
    setSession(null);
    setOverlayOpen(false);
    await capsuleApi.stopFocusCapsule();
  }, []);

  const completeNow = useCallback(async () => {
    if (!session) return;
    await finishSession(session);
  }, [session, finishSession]);

  return {
    session,
    overlayOpen,
    setOverlayOpen,
    startFocus,
    togglePause,
    stopFocus,
    completeNow,
  };
}
