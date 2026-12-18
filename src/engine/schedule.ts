import { Task } from "../types/quests";
import { dayOfWeekMon0, daysBetween, parseDay } from "./dates";

export function isScheduledOn(q: Task, day: string): boolean {
  if (q.kind !== "routine") return false;
  const rule = q.repeat ?? { type: "daily" as const };
  switch (rule.type) {
    case "daily":
      return true;
    case "weekdays":
      return rule.days.includes(dayOfWeekMon0(day));
    case "interval": {
      const every = Math.max(1, Math.floor(rule.every));
      const diff = daysBetween(rule.anchor, day);
      return diff >= 0 && diff % every === 0;
    }
    case "monthly": {
      const d = parseDay(day);
      const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      return d.getDate() === Math.min(Math.max(1, rule.day), lastDay);
    }
  }
}

export function describeRepeat(q: Pick<Task, "kind" | "repeat">): string {
  if (q.kind !== "routine") return "";
  const rule = q.repeat ?? { type: "daily" as const };
  const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  switch (rule.type) {
    case "daily":
      return "Every day";
    case "weekdays":
      if (rule.days.length === 5 && [0, 1, 2, 3, 4].every((d) => rule.days.includes(d))) return "Weekdays";
      if (rule.days.length === 2 && rule.days.includes(5) && rule.days.includes(6)) return "Weekends";
      return [...rule.days].sort().map((d) => names[d]).join(" · ");
    case "interval":
      return rule.every === 1 ? "Every day" : `Every ${rule.every} days`;
    case "monthly":
      return `Monthly · day ${rule.day}`;
  }
}
