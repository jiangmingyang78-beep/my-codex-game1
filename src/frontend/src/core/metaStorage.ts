import { META_STORAGE_KEY } from "@/shared/metaUnlocks.js";
import { recordEternalBest } from "@/systems/eternal/eternalWorld";
import {
  type MetaState,
  editableMetaDocument,
  encodeMeta,
  normalizeMeta,
} from "./metaDocument";
import { type MetaRunUpdate, applyMetaRunUpdate } from "./metaRunProgress";
import type { StorageLike } from "./storage";

export interface MetaUpdate {
  run?: MetaRunUpdate;
  score?: { survivedSec: number; kills: number };
}

export type MetaLock = <T>(work: () => T) => Promise<T>;

export function applyMetaUpdate(meta: MetaState, update: MetaUpdate) {
  const run = applyMetaRunUpdate(meta, update.run);
  const score =
    update.score &&
    recordEternalBest(meta, update.score.survivedSec, update.score.kills);
  return { ...run, score, changed: run.changed || Boolean(score?.changed) };
}

type MetaEffects = ReturnType<typeof applyMetaUpdate>;
type CommitResult =
  | { ok: true; meta: MetaState; effects: MetaEffects }
  | { ok: false; effects?: MetaEffects };

/** The lock serializes supported writers across tabs. A single setItem commits all progress. */
export async function commitMetaUpdate(
  storage: StorageLike | null,
  lock: MetaLock | undefined,
  update: MetaUpdate,
): Promise<CommitResult> {
  if (!lock || !storage) return { ok: false as const };
  try {
    return await lock(() => {
      const before = storage.getItem(META_STORAGE_KEY);
      const document = editableMetaDocument(before);
      const meta = normalizeMeta(document);
      const effects = applyMetaUpdate(meta, update);
      if (effects.changed) {
        const next = encodeMeta(document, meta);
        if (storage.getItem(META_STORAGE_KEY) !== before)
          return { ok: false as const };
        try {
          storage.setItem(META_STORAGE_KEY, next);
        } catch {
          return { ok: false as const, effects };
        }
      }
      return { ok: true as const, meta, effects };
    });
  } catch {
    return { ok: false as const };
  }
}
