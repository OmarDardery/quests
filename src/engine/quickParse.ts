import { Repeat, TaskList } from "../types/quests";
import { addDays, dayOfWeekMon0 } from "./dates";

export interface Parsed {
  title: string;
  date: string | null;
  time: string | null;
  repeat: Repeat | null;
  listId: string | null;
}

const DAYS: Record<string, number> = {
  mon: 0, monday: 0, tue: 1, tues: 1, tuesday: 1, wed: 2, wednesday: 2, thu: 3, thur: 3, thurs: 3, thursday: 3,
  fri: 4, friday: 4, sat: 5, saturday: 5, sun: 6, sunday: 6,
};
const DAY_RE = "(?:mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)";
const UNITS: Record<string, Repeat["unit"]> = { day: "day", days: "day", week: "week", weeks: "week", month: "month", months: "month", year: "year", years: "year" };

function nextWeekday(today: string, wd: number): string {
  return addDays(today, (wd - dayOfWeekMon0(today) + 7) % 7);
}

function toTime(h: number, m: number, ampm: string | undefined): string | null {
  if (ampm) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (ampm.toLowerCase() === "pm" ? 12 : 0);
  }
  if (h > 23 || m > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Reads a one-line task: "Laundry every sat at 10am #chores", "Call mum tomorrow 6pm",
 * "Pay rent every month", "Flashcards daily". Recognised phrases are removed from the title.
 */
export function parseQuick(input: string, today: string, lists: TaskList[]): Parsed {
  let text = ` ${input.trim()} `;
  const out: Parsed = { title: "", date: null, time: null, repeat: null, listId: null };
  const take = (re: RegExp, fn: (m: RegExpExecArray) => boolean | void) => {
    const m = re.exec(text);
    if (m && fn(m) !== false) text = text.slice(0, m.index) + " " + text.slice(m.index + m[0].length);
  };

  // #list
  take(/\s#([\p{L}\p{N}_-]+)(?=\s)/u, (m) => {
    const key = m[1].toLowerCase();
    const hit = lists.find((l) => l.name.toLowerCase().replace(/\s+/g, "") === key) ?? lists.find((l) => l.name.toLowerCase().startsWith(key));
    if (!hit) return false;
    out.listId = hit.id;
  });

  // Repeats
  take(new RegExp(`\\s(?:every|each)\\s+(${DAY_RE}(?:\\s*(?:,|and|&)\\s*${DAY_RE})*)(?=\\s)`, "i"), (m) => {
    const days = m[1].toLowerCase().split(/\s*(?:,|and|&)\s*/).map((d) => DAYS[d]).filter((d) => d !== undefined);
    out.repeat = { every: 1, unit: "week", weekdays: [...new Set(days)].sort() };
    out.date = today;
  });
  if (!out.repeat)
    take(/\s(?:every|each)\s+(?:(\d{1,3}|other)\s+)?(days?|weeks?|months?|years?)(?=\s)/i, (m) => {
      const n = m[1] ? (m[1].toLowerCase() === "other" ? 2 : Number(m[1])) : 1;
      out.repeat = { every: Math.max(1, n), unit: UNITS[m[2].toLowerCase()], weekdays: [] };
    });
  if (!out.repeat)
    take(/\s(daily|weekly|monthly|yearly|annually|every\s+weekday|weekdays|every\s+weekend|weekends)(?=\s)/i, (m) => {
      const w = m[1].toLowerCase().replace(/\s+/g, " ");
      if (w === "daily") out.repeat = { every: 1, unit: "day", weekdays: [] };
      else if (w === "weekly") out.repeat = { every: 1, unit: "week", weekdays: [] };
      else if (w === "monthly") out.repeat = { every: 1, unit: "month", weekdays: [] };
      else if (w === "yearly" || w === "annually") out.repeat = { every: 1, unit: "year", weekdays: [] };
      else if (w.includes("weekend")) out.repeat = { every: 1, unit: "week", weekdays: [5, 6] };
      else out.repeat = { every: 1, unit: "week", weekdays: [0, 1, 2, 3, 4] };
    });

  // Time: "at 7", "at 7:30pm", "7pm", "19:30"
  take(/\s(?:at\s+)?(\d{1,2}):(\d{2})\s*(am|pm)?(?=\s)/i, (m) => {
    const t = toTime(Number(m[1]), Number(m[2]), m[3]);
    if (!t) return false;
    out.time = t;
  });
  if (!out.time)
    take(/\s(?:at\s+)?(\d{1,2})\s*(am|pm)(?=\s)/i, (m) => {
      const t = toTime(Number(m[1]), 0, m[2]);
      if (!t) return false;
      out.time = t;
    });
  if (!out.time)
    take(/\sat\s+(\d{1,2})(?=\s)/i, (m) => {
      const t = toTime(Number(m[1]), 0, undefined);
      if (!t) return false;
      out.time = t;
    });

  // Dates
  take(/\s(today|tonight|tomorrow|tmrw|tmr)(?=\s)/i, (m) => {
    out.date = /^to(day|night)$/i.test(m[1]) ? today : addDays(today, 1);
  });
  take(/\sin\s+(\d{1,3})\s+(days?|weeks?)(?=\s)/i, (m) => {
    out.date = addDays(today, Number(m[1]) * (m[2].toLowerCase().startsWith("week") ? 7 : 1));
  });
  take(/\snext\s+week(?=\s)/i, () => {
    out.date = nextWeekday(addDays(today, 1), 0);
  });
  take(new RegExp(`\\s(?:on\\s+|next\\s+)?(${DAY_RE})(?=\\s)`, "i"), (m) => {
    if (out.repeat?.unit === "week" && out.repeat.weekdays.length) return false;
    out.date = nextWeekday(today, DAYS[m[1].toLowerCase()]);
  });

  if (out.repeat && !out.date) out.date = today;
  out.title = text.replace(/\s+/g, " ").trim();
  if (!out.title) out.title = input.trim();
  return out;
}
