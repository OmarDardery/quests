import { AppSettings } from "../types/quests";

type Haptic = "light" | "success" | "heavy" | "error";
type Sound = "pass" | "chest" | "clear";

const PATTERNS: Record<Haptic, number | number[]> = {
  light: 10,
  success: [12, 40, 18],
  heavy: [20, 30, 40],
  error: [30, 40, 30],
};

let audio: AudioContext | null = null;

function tone(freqs: number[], step = 0.07, gain = 0.06) {
  try {
    audio ??= new AudioContext();
    const t0 = audio.currentTime;
    freqs.forEach((f, i) => {
      const osc = audio!.createOscillator();
      const g = audio!.createGain();
      osc.type = "triangle";
      osc.frequency.value = f;
      const start = t0 + i * step;
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(gain, start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, start + step * 2.4);
      osc.connect(g).connect(audio!.destination);
      osc.start(start);
      osc.stop(start + step * 2.6);
    });
  } catch {
    // Audio unavailable; stay silent.
  }
}

/** Haptics and short synthesized sounds, each gated by the player's settings. */
export const feedback = {
  haptic(kind: Haptic, settings: Pick<AppSettings, "hapticsEnabled">) {
    if (!settings.hapticsEnabled || typeof navigator === "undefined" || !("vibrate" in navigator)) return;
    try {
      navigator.vibrate(PATTERNS[kind]);
    } catch {
      // ignore
    }
  },
  sound(kind: Sound, settings: Pick<AppSettings, "soundsEnabled">) {
    if (!settings.soundsEnabled) return;
    if (kind === "pass") tone([523, 659, 784]);
    if (kind === "chest") tone([392, 523, 659, 1046], 0.06);
    if (kind === "clear") tone([523, 659, 784, 1046, 1318], 0.09, 0.07);
  },
};
