import { AppState, Task } from "../types/quests";
import { createInitialState } from "./seed";

export function makeTask(over: Partial<Task> = {}): Task {
  return {
    id: over.id ?? "t1",
    title: "Task",
    noteIds: [],
    haunt: null,
    listId: null,
    date: "2026-12-01",
    time: null,
    repeat: { every: 1, unit: "day", weekdays: [] },
    subtasks: [],
    completedDay: null,
    completedAt: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    ...over,
  };
}

export const oneOff = (over: Partial<Task> = {}) => makeTask({ repeat: null, date: null, ...over });

export function makeState(now: Date, tasks: Task[] = []): AppState {
  const s = createInitialState(now, [], false, "Tester");
  s.settings.onboarded = true;
  s.tasks = tasks;
  return s;
}
