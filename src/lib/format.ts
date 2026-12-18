import { addDays, daysBetween, parseDay } from "../engine/dates";

const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "Today", "Tomorrow", "Yesterday", a weekday within the next 6 days, else "Sat 20 Dec". */
export function dayLabel(day: string, today: string): string {
  const diff = daysBetween(today, day);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  const d = parseDay(day);
  if (diff > 1 && diff < 7) return WEEKDAY[d.getDay()];
  const sameYear = day.slice(0, 4) === today.slice(0, 4);
  return `${WEEKDAY[d.getDay()].slice(0, 3)} ${d.getDate()} ${MONTH[d.getMonth()]}${sameYear ? "" : ` ${d.getFullYear()}`}`;
}

export function longDate(day: string): string {
  const d = parseDay(day);
  return `${WEEKDAY[d.getDay()]}, ${d.getDate()} ${MONTH_LONG[d.getMonth()]}`;
}

/** 24h "18:30" → locale-ish "18:30" (kept 24h; Android users mostly see 24h or the system picker). */
export const timeLabel = (t: string) => t;

export function nextSaturday(today: string): string {
  const dow = parseDay(today).getDay();
  return addDays(today, ((6 - dow + 7) % 7) || 7);
}

export function nextMonday(today: string): string {
  const dow = parseDay(today).getDay();
  return addDays(today, ((1 - dow + 7) % 7) || 7);
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
