import { capsuleApi } from "./bridge";
import { isTauriRuntime } from "./persist";

/** Maps to Android's haptic constants (tick, confirm, reject...) through the native plugin. */
export type Haptic = "selection" | "light" | "success" | "error" | "heavy" | "toggleOn" | "toggleOff" | "drag";

let enabled = true;
let sounds = false;
let audio: AudioContext | null = null;

export function configureFeedback(opts: { haptics: boolean; sounds: boolean }) {
  enabled = opts.haptics;
  sounds = opts.sounds;
}

const WEB_MS: Record<Haptic, number> = { selection: 4, light: 6, success: 12, error: 24, heavy: 18, toggleOn: 6, toggleOff: 4, drag: 10 };

export function haptic(kind: Haptic) {
  if (!enabled) return;
  if (isTauriRuntime()) {
    void capsuleApi.haptic(kind).catch(() => {});
  } else if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(WEB_MS[kind]);
    } catch {
      // ignore
    }
  }
}

/** A soft two-note tick when something is done. Off by default. */
export function doneSound(cleared = false) {
  if (!sounds) return;
  try {
    audio ??= new AudioContext();
    const t0 = audio.currentTime;
    (cleared ? [660, 880, 1175] : [880, 1320]).forEach((f, i) => {
      const osc = audio!.createOscillator();
      const g = audio!.createGain();
      osc.type = "sine";
      osc.frequency.value = f;
      const start = t0 + i * 0.06;
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(0.05, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
      osc.connect(g).connect(audio!.destination);
      osc.start(start);
      osc.stop(start + 0.2);
    });
  } catch {
    // no audio
  }
}
