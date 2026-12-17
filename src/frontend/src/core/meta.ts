import { META_STORAGE_KEY, parseMetaDocument } from "@/shared/metaUnlocks.js";
import {
  type MetaState,
  editableMetaDocument,
  emptyMeta,
  encodeMeta,
  normalizeMeta,
} from "./metaDocument";
import { type StorageLike, replaceStorageValue } from "./storage";

export { type MetaState, emptyMeta, isHeroUnlocked } from "./metaDocument";
export { applyRunEventsToMeta } from "./metaRunProgress";

const observed = new WeakMap<MetaState, string | null>();

const observedMeta = (meta: MetaState) => observed.get(meta) ?? null;
const observeMeta = (meta: MetaState, raw: string | null) =>
  observed.set(meta, raw);

export function loadMeta(storage: StorageLike | null): MetaState {
  try {
    const raw = storage?.getItem(META_STORAGE_KEY) ?? null;
    const meta = normalizeMeta(parseMetaDocument(raw));
    observeMeta(meta, raw);
    return meta;
  } catch {
    return emptyMeta();
  }
}

/** Snapshot writer for atomic storage adapters. Browser writers commit run updates under a lock. */
export function saveMeta(
  storage: StorageLike | null,
  meta: MetaState,
): boolean {
  if (!storage?.[replaceStorageValue]) return false;
  try {
    const before = observedMeta(meta);
    const next = encodeMeta(editableMetaDocument(before), meta);
    if (!storage[replaceStorageValue](META_STORAGE_KEY, before, next))
      return false;
    observeMeta(meta, next);
    return true;
  } catch {
    return false;
  }
}
