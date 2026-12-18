import { AddDefaults } from "../components/QuickAdd";
import { AppModel } from "../hooks/useApp";
import { Task, TaskList } from "../types/quests";

export interface ViewCtx {
  app: AppModel;
  today: string;
  lists: Map<string, TaskList>;
  toggle: (t: Task) => void;
  open: (t: Task) => void;
  remove: (t: Task) => void;
  add: (d: AddDefaults) => void;
}
