import { AppState, Task } from "../types/quests";
import { createInitialState } from "./seed";

export function makeTask(over: Partial<Task> = {}): Task {
  return {
    id: over.id ?? "t1",
    title: "Task",
    notes: "",
    kind: "routine",
    projectId: null,
    weight: 2,
    targetCount: 1,
    currentCount: 0,
    checklist: [],
    focusMinutes: 25,
    dueDate: null,
    repeat: { type: "daily" },
    slot: "anytime",
    reminderTime: null,
    completedDay: null,
    completedAt: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    ...over,
  };
}

export function makeState(now: Date, tasks: Task[] = []): AppState {
  const s = createInitialState(now, "blank", "Tester");
  s.settings.onboarded = true;
  s.tasks = tasks;
  return s;
}
