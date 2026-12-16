import { AiRequest } from "../components/AiAssistSheet";
import { Game } from "../hooks/useGame";
import { Campaign, IrlReward, Quest, QuestKind } from "../types/quests";

export interface ViewCtx {
  game: Game;
  today: string;
  openMission: (q: Quest | null, defaults?: Partial<{ kind: QuestKind; campaignId: string | null; dueDate: string | null }>) => void;
  openCampaign: (c: Campaign | null) => void;
  openReward: (r: IrlReward | null) => void;
  openAi: (r: AiRequest) => void;
  openHelp: () => void;
  startFocus: (q: Quest | null, minutes?: number) => void;
  missionHandlers: {
    onComplete: (id: string) => void;
    onStep: (id: string, delta: number) => void;
    onToggleObjective: (questId: string, subId: string) => void;
    onFocus: (q: Quest) => void;
    onEdit: (q: Quest) => void;
  };
}
