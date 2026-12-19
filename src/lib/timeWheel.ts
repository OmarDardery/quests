export interface WheelItem<T> {
  value: T;
  label: string;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "07:05" → [7, 5]; anything unreadable falls back to [fallback]. */
export function splitTime(t: string | null, fallback = "09:00"): [number, number] {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t ?? "") ?? /^(\d{1,2}):(\d{2})$/.exec(fallback)!;
  return [Math.min(23, Number(m[1])), Math.min(59, Number(m[2]))];
}

export const joinTime = (h: number, m: number) => `${pad(h)}:${pad(m)}`;

export const hourItems = (): WheelItem<number>[] => Array.from({ length: 24 }, (_, h) => ({ value: h, label: pad(h) }));

/** Every 5 minutes, plus [current] if it falls between (a saved 07:03 stays 07:03). */
export function minuteItems(current: number): WheelItem<number>[] {
  const vals = Array.from({ length: 12 }, (_, i) => i * 5);
  if (!vals.includes(current)) vals.push(current);
  return vals.sort((a, b) => a - b).map((m) => ({ value: m, label: pad(m) }));
}

export function addMinutes(t: string, minutes: number): string {
  const [h, m] = splitTime(t);
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440;
  return joinTime(Math.floor(total / 60), total % 60);
}
