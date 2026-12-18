import { AiRequest } from "../components/AiAssistSheet";
import { TaskDefaults } from "../components/TaskEditor";
import { TaskHandlers } from "../components/TaskCard";
import { AppModel } from "../hooks/useApp";
import { Project, Task } from "../types/quests";

export interface ViewCtx {
  app: AppModel;
  today: string;
  openTask: (t: Task | null, defaults?: Partial<TaskDefaults>) => void;
  openProject: (p: Project | null) => void;
  openAi: (r: AiRequest) => void;
  openHelp: () => void;
  taskHandlers: TaskHandlers;
}

/** "Mon 21 Dec" style label for a YYYY-MM-DD day. */
export function shortDate(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}
