import { type GameCommands, defaultGameBridge } from "../bridge/gameBridge";
import { beginRun, returnToTitle } from "../session/activeRun";
import { selectTitleHero } from "./titleInfo";

export type {
  DevCommands,
  DevEnemyOption,
  EternalCommands,
  GameCommands,
} from "../bridge/gameBridge";

defaultGameBridge.setPageCommands({
  selectHero: selectTitleHero,
  newGame: (difficultyContractIds) => beginRun("new", difficultyContractIds),
  newEternal: () => beginRun("eternal"),
  continueGame: () => beginRun("continue"),
  toTitle: async () => {
    returnToTitle();
    return true;
  },
});

export const commands: GameCommands = defaultGameBridge.commands;

export function bindCommands(handlers: Partial<GameCommands>): () => void {
  return defaultGameBridge.bindCommands(handlers);
}
