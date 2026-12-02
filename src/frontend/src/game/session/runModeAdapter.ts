import type {
  GameEvent,
  HudModel,
  MetaState,
  RunConfig,
  RunState,
  SaveResult,
  StorageLike,
  Systems,
} from "@/core";
import type { EternalRecord } from "@/systems/eternal/eternalMeta";
import { createAdventureModeAdapter } from "./adventureModeAdapter";
import { eternalModeAdapter } from "./eternalModeAdapter";

export type StartMode = "new" | "continue" | "eternal";

export interface IRunModeAdapter {
  readonly isEternal: boolean;
  prepare(
    storage: StorageLike | null,
    newRunSavedAt?: number | null,
    difficultyContractIds?: readonly string[],
  ): {
    base: Systems;
    config: RunConfig;
    snapshot?: RunState | null;
    notice?: string | null;
  };
  initialize?(state: RunState, sys: Systems): void;
  afterStep?(
    state: RunState,
    sys: Systems,
    sec: number,
    events: GameEvent[],
  ): void;
  patchHud?(hud: HudModel, state: RunState, sys: Systems): HudModel;
  recordResult?(
    meta: MetaState,
    state: RunState,
  ): { record: EternalRecord; changed: boolean } | undefined;
  clearSave?(storage: StorageLike | null): void;
  /** Only modes with a run save implement this operation. */
  save?(
    storage: StorageLike | null,
    state: RunState,
    sys: Systems,
  ): Promise<SaveResult>;
}

export function createRunModeAdapter(mode: StartMode): IRunModeAdapter {
  return mode === "eternal"
    ? eternalModeAdapter
    : createAdventureModeAdapter(mode === "continue");
}
