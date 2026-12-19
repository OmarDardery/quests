import { AppSettings, AppState, ListColor, ListIcon, LiveSettings, PlannerSettings, Repeat, Task, TaskList } from "../types/quests";
import { cycleDay } from "./dates";


export const LIST_COLORS: Record<ListColor, string> = {
  red: "#CE2029",
  orange: "#C8651B",
  yellow: "#B8860B",
  green: "#2F6B3A",
  mint: "#2E8B7A",
  teal: "#1F7A8C",
  blue: "#285DCB",
  indigo: "#3B4BA8",
  purple: "#6E4AA8",
  pink: "#B83A6B",
  brown: "#8A6A45",
  gray: "#6B7785",
};
export const NO_LIST_COLOR = LIST_COLORS.gray;

let seq = 0;
export function newId(prefix: string): string {
  const rnd =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${rnd}`;
}

const rep = (unit: Repeat["unit"], every = 1, weekdays: number[] = []): Repeat => ({ unit, every, weekdays });

function buildTask(over: Partial<Task> & { title: string }, nowIso: string): Task {
  return {
    id: newId("t"),
    noteIds: [],
    haunt: null,
    listId: null,
    date: null,
    time: null,
    repeat: null,
    subtasks: [],
    completedDay: null,
    completedAt: null,
    createdAt: nowIso,
    ...over,
  };
}

export type StarterList = "chores" | "routine" | "study" | "work" | "personal";

interface Starter {
  name: string;
  color: ListColor;
  icon: ListIcon;
  examples: { title: string; repeat?: Repeat; time?: string; inDays?: number }[];
}

export const STARTERS: Record<StarterList, Starter> = {
  chores: {
    name: "Chores",
    color: "orange",
    icon: "home",
    examples: [
      { title: "Dishes", repeat: rep("day"), time: "20:00" },
      { title: "Laundry", repeat: rep("week", 1, [2, 5]) },
      { title: "Take out the trash", repeat: rep("week", 1, [0, 3]) },
    ],
  },
  routine: {
    name: "Routine",
    color: "purple",
    icon: "repeat",
    examples: [
      { title: "Make the bed", repeat: rep("day"), time: "08:00" },
      { title: "Water the plants", repeat: rep("day", 3) },
    ],
  },
  study: {
    name: "Study",
    color: "blue",
    icon: "book",
    examples: [
      { title: "Review lecture notes", repeat: rep("week", 1, [0, 1, 2, 3, 4]) },
      { title: "Flashcards", repeat: rep("day"), time: "21:00" },
    ],
  },
  work: {
    name: "Work",
    color: "teal",
    icon: "briefcase",
    examples: [{ title: "Clear the inbox", repeat: rep("week", 1, [0, 1, 2, 3, 4]), time: "09:30" }],
  },
  personal: {
    name: "Personal",
    color: "green",
    icon: "user",
    examples: [{ title: "Call the dentist", inDays: 0 }],
  },
};

/** Starter steps for the day planner's routines. */
export const ROUTINE_TEMPLATES: Record<"morning" | "evening", string[]> = {
  morning: ["Water", "Stretch", "Shower", "Plan the day"],
  evening: ["Tidy up", "Lay out tomorrow", "Screens off", "Read"],
};

export function defaultPlanner(): PlannerSettings {
  return {
    enabled: false,
    wake: "07:00",
    bed: "23:00",
    weekendWake: "09:00",
    weekendBed: "00:00",
    windDownMinutes: 30,
    alarm: { enabled: true, sound: null, soundTitle: null, vibrate: true, snoozeMinutes: 9, gradual: true },
    quietAtNight: true,
    sleepIsland: "moon",
    morningRoutine: true,
    eveningRoutine: true,
  };
}

export function defaultLive(): LiveSettings {
  return { promote: "matters", lockScreen: "full", style: "timeline", calendar: false, focusMinutes: 25 };
}

export function defaultSettings(onboarded: boolean): AppSettings {
  return {
    dailyResetHour: 4,
    weekStart: 0,
    theme: "system",
    palette: "quests",
    systemColors: null,
    dailyCapsuleEnabled: true,
    islandEnabled: false,
    islandAlerts: true,
    islandHideFullscreen: true,
    islandHideWhenDone: false,
    briefEnabled: true,
    briefTime: "08:00",
    checkEnabled: true,
    checkTime: "21:00",
    remindersEnabled: true,
    eodWarningEnabled: true,
    eodWarningHours: 3,
    soundsEnabled: false,
    hapticsEnabled: true,
    onboarded,
    planner: defaultPlanner(),
    plannerCard: "done",
    keepFinishedDays: 90,
    live: defaultLive(),
  };
}

export function createInitialState(now: Date, starters: StarterList[], examples: boolean, name = ""): AppState {
  const nowIso = now.toISOString();
  const settings = defaultSettings(false);
  const today = cycleDay(now, settings.dailyResetHour);
  const lists: TaskList[] = [];
  const tasks: Task[] = [];
  for (const key of starters) {
    const s = STARTERS[key];
    const list: TaskList = { id: newId("l"), name: s.name, color: s.color, icon: s.icon, createdAt: nowIso };
    lists.push(list);
    if (!examples) continue;
    for (const e of s.examples) {
      const date = e.repeat ? today : e.inDays === undefined ? null : today;
      tasks.push(buildTask({ title: e.title, listId: list.id, repeat: e.repeat ?? null, time: e.time ?? null, date }, nowIso));
    }
  }
  return {
    schemaVersion: 6,
    profile: { name: name.trim() },
    settings,
    lastDailyCycle: today,
    tasks,
    lists,
    notes: [],
    log: [],
    disruptions: [],
    focus: null,
  };
}
