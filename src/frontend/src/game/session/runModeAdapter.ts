import { liveWorld } from "@/adapters/liveWorld";
import { readPast } from "@/adapters/pastAdapter";
import {
  type GameEvent,
  type MetaState,
  type RunConfig,
  type RunState,
  type SaveResult,
  type StorageLike,
  type Systems,
  clearRun,
  getSystems,
  loadRun,
  saveRun,
} from "@/core";
import { encodeRun } from "@/core/runArchive";
import {
  initEternalRun,
  stepEternalDirector,
} from "@/systems/eternal/eternalDirector";
import { getEternalRuntime } from "@/systems/eternal/eternalRuntime";
import {
  type EternalRecord,
  createEternalSystems,
  recordEternalBest,
} from "@/systems/eternal/eternalWorld";
import { withRunSaveLock } from "./runSaveLock";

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

const eternalModeAdapter: IRunModeAdapter = {
  isEternal: true,
  prepare() {
    const base = createEternalSystems();
    return { base, config: { systems: base } };
  },
  initialize: initEternalRun,
  afterStep: stepEternalDirector,
  recordResult(meta, state) {
    const runtime = getEternalRuntime(state);
    if (!runtime) return;
    return recordEternalBest(meta, runtime.combatElapsedSec, runtime.kills);
  },
};

function createAdventureModeAdapter(resume: boolean): IRunModeAdapter {
  let savedAt: number | null = null;
  return {
    isEternal: false,
    prepare(storage, newRunSavedAt, difficultyContractIds) {
      const base = getSystems();
      const load =
        resume || newRunSavedAt === undefined ? loadRun(storage, base) : null;
      savedAt = load ? load.savedAt : (newRunSavedAt ?? null);
      return {
        base,
        config: {
          difficultyContractIds: resume ? undefined : difficultyContractIds,
        },
        snapshot: resume ? load?.snapshot : undefined,
        notice: resume ? load?.notice : undefined,
      };
    },
    async save(storage, state, sys): Promise<SaveResult> {
      try {
        const result = await withRunSaveLock<SaveResult>(
          storage,
          (slots, committed) => {
            if (state.status !== "playing")
              return { ok: false, reason: "run_ended" };
            return saveRun(slots, state, sys, savedAt, committed);
          },
        );
        if (result.ok) savedAt = result.savedAt;
        return result;
      } catch {
        return { ok: false, reason: "storage_error" };
      }
    },
    clearSave(storage): void {
      void withRunSaveLock(storage, (slots, committed) =>
        clearRun(slots, savedAt, committed)
          ? { ok: true, savedAt: null, clearedThrough: savedAt }
          : { ok: false },
      ).catch(() => {});
    },
  };
}

export function createRunModeAdapter(mode: StartMode): IRunModeAdapter {
  if (liveWorld?.shard === "adventure") {
    const world = liveWorld;
    return {
      isEternal: false,
      prepare() {
        if (!world.raw) throw new Error("No confirmed hero");
        return {
          base: getSystems(),
          config: {},
          snapshot: readPast(world.raw),
        };
      },
      async save(_storage, state) {
        if (state.status !== "playing" || world.frozen)
          return { ok: false, reason: "run_ended" };
        const savedAt = Date.now();
        return (await world.save(encodeRun(state, savedAt, true)))
          ? { ok: true, savedAt }
          : { ok: false, reason: "storage_error" };
      },
    };
  }
  return mode === "eternal"
    ? eternalModeAdapter
    : createAdventureModeAdapter(mode === "continue");
}
