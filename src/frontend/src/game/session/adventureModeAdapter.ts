import {
  type RunState,
  type SaveResult,
  type StorageLike,
  type Systems,
  clearRun,
  getSystems,
  loadRun,
  saveRun,
} from "@/core";
import { withRunSaveLock } from "./runSaveLock";

export function createAdventureModeAdapter(resume: boolean) {
  let savedAt: number | null = null;
  return {
    isEternal: false,
    prepare(
      storage: StorageLike | null,
      newRunSavedAt?: number | null,
      difficultyContractIds?: readonly string[],
    ) {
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
    async save(
      storage: StorageLike | null,
      state: RunState,
      sys: Systems,
    ): Promise<SaveResult> {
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
    clearSave(storage: StorageLike | null): void {
      void withRunSaveLock(storage, (slots, committed) =>
        clearRun(slots, savedAt, committed)
          ? { ok: true, savedAt: null, clearedThrough: savedAt }
          : { ok: false },
      ).catch(() => {});
    },
  };
}
