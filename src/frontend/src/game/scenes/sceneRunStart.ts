import { RunSession, type StartMode } from "../session/RunSession";
import { takePendingRun } from "../session/activeRun";

export interface SceneStartOptions {
  mode?: StartMode;
  fromTitle?: boolean;
  heroId?: string;
  difficultyContractIds?: readonly string[];
}

export function attachSceneRun(start: SceneStartOptions): RunSession | null {
  const pending = takePendingRun();
  if (pending || start.fromTitle) return pending;
  return new RunSession(
    start.mode ?? "new",
    start.heroId,
    undefined,
    start.difficultyContractIds,
  );
}
