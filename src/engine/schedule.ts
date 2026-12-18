import { Repeat, Task } from "../types/quests";
import { addDays, dayOfWeekMon0, daysBetween, parseDay } from "./dates";

const WEEKDAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function monthsBetween(a: string, b: string): number {
  const x = parseDay(a);
  const y = parseDay(b);
  return (y.getFullYear() - x.getFullYear()) * 12 + (y.getMonth() - x.getMonth());
}

function sameDayOfMonth(anchor: string, day: string): boolean {
  const a = parseDay(anchor);
  const d = parseDay(day);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return d.getDate() === Math.min(a.getDate(), last);
}

export function weekdaysOf(r: Repeat, anchor: string): number[] {
  return r.weekdays.length ? r.weekdays : [dayOfWeekMon0(anchor)];
}

/** Does a repeating task have an occurrence on `day`? */
export function occursOn(t: Pick<Task, "repeat" | "date">, day: string): boolean {
  const r = t.repeat;
  if (!r || !t.date || day < t.date) return false;
  const n = Math.max(1, Math.floor(r.every));
  switch (r.unit) {
    case "day":
      return daysBetween(t.date, day) % n === 0;
    case "week": {
      if (!weekdaysOf(r, t.date).includes(dayOfWeekMon0(day))) return false;
      const monday = (d: string) => addDays(d, -dayOfWeekMon0(d));
      return Math.floor(daysBetween(monday(t.date), monday(day)) / 7) % n === 0;
    }
    case "month":
      return monthsBetween(t.date, day) % n === 0 && sameDayOfMonth(t.date, day);
    case "year":
      return monthsBetween(t.date, day) % (12 * n) === 0 && sameDayOfMonth(t.date, day);
  }
}

/** First occurrence on or after `from`, within two years. */
export function nextOccurrence(t: Pick<Task, "repeat" | "date">, from: string): string | null {
  if (!t.repeat || !t.date) return null;
  let d = from < t.date ? t.date : from;
  for (let i = 0; i < 800; i++, d = addDays(d, 1)) if (occursOn(t, d)) return d;
  return null;
}

const isSet = (days: number[], set: number[]) => days.length === set.length && set.every((d) => days.includes(d));

export function describeRepeat(r: Repeat | null, anchor: string | null): string {
  if (!r) return "Never";
  const n = Math.max(1, Math.floor(r.every));
  switch (r.unit) {
    case "day":
      return n === 1 ? "Daily" : `Every ${n} days`;
    case "week": {
      const days = [...(anchor ? weekdaysOf(r, anchor) : r.weekdays)].sort();
      if (n === 1 && isSet(days, [0, 1, 2, 3, 4])) return "Weekdays";
      if (n === 1 && isSet(days, [5, 6])) return "Weekends";
      if (n === 1 && days.length === 7) return "Daily";
      const base = n === 1 ? "Weekly" : `Every ${n} weeks`;
      const explicit = r.weekdays.length > 1 || (r.weekdays.length === 1 && anchor && r.weekdays[0] !== dayOfWeekMon0(anchor));
      return explicit ? `${base} on ${days.map((d) => WEEKDAY_SHORT[d]).join(", ")}` : base;
    }
    case "month":
      return n === 1 ? "Monthly" : `Every ${n} months`;
    case "year":
      return n === 1 ? "Yearly" : `Every ${n} years`;
  }
}
