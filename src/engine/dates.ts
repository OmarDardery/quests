/** Local-time day math. A "cycle day" runs from the reset hour to the next day's reset hour. */

const pad = (n: number) => String(n).padStart(2, "0");

export function toDayString(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDay(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function cycleDay(now: Date, resetHour: number): string {
  const shifted = new Date(now);
  if (now.getHours() < resetHour) shifted.setDate(shifted.getDate() - 1);
  return toDayString(shifted);
}

export function addDays(day: string, n: number): string {
  const d = parseDay(day);
  d.setDate(d.getDate() + n);
  return toDayString(d);
}

/** Whole days from a to b (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86_400_000);
}

export function dayOfWeekMon0(day: string): number {
  return (parseDay(day).getDay() + 6) % 7;
}

/** Wall-clock instant of HH:MM within a cycle day (times before the reset hour fall on the next calendar day). */
export function instantInCycle(day: string, hhmm: string, resetHour: number): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  const d = parseDay(day);
  if (h < resetHour) d.setDate(d.getDate() + 1);
  d.setHours(h, min, 0, 0);
  return d.getTime();
}
