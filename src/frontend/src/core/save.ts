import { loadMeta } from "./meta";
import { capImportedMetaProgress } from "./metaRunProgress";
import { prepareRunExport } from "./portableRunExport";
import {
  MAX_IMPORT_BYTES,
  clearEnvelopeCache,
  encodeRun,
  isFutureSlot,
  parseEnvelope,
  parseSnapshot,
  readSlots,
  readStoredSlots,
} from "./runSaveEnvelope";
import type { StorageLike } from "./storage";
import { getSystems } from "./systems";
import type { RunState, Systems } from "./types";

export { MAX_IMPORT_BYTES } from "./runSaveEnvelope";
export { encounterProgressForSave } from "./saveMigration";

type LoadStatus =
  | "empty"
  | "ok"
  | "recovered_backup"
  | "fallback_new"
  | "unavailable";

export interface LoadResult {
  status: LoadStatus;
  /** Validated state to continue from; null means start a new game. */
  snapshot: RunState | null;
  /** Revision of the observed slots; null means both slots were empty. */
  savedAt: number | null;
  /** Player notice when something went wrong, or null otherwise. */
  notice: string | null;
}

type StorageFailure = "storage_unavailable" | "storage_error";

export type SaveResult =
  | { ok: true; savedAt: number }
  | {
      ok: false;
      reason: StorageFailure | "run_ended" | "future_version" | "stale_tab";
    };

type ReadFailure =
  | StorageFailure
  | "empty"
  | "invalid_save"
  | "version_mismatch"
  | "future_version";

export type ExportResult = string | { ok: false; reason: ReadFailure };
export type ImportResult = SaveResult | { ok: false; reason: string };

/** Last Adventure mutation recorded independently of the browser's localStorage cache. */
export interface CommittedRunRevision {
  savedAt: number;
  cleared: boolean;
}

/** Reads the run save, falling back to the last working backup. */
export function loadRun(
  storage: StorageLike | null,
  systems: Systems = getSystems(),
): LoadResult {
  const { savedAt, result } = readSlots(storage, systems);
  if (typeof result !== "string") {
    return {
      status: result.fromBackup ? "recovered_backup" : "ok",
      snapshot: result.snapshot,
      savedAt,
      notice: result.fromBackup
        ? "The save was damaged. The last working backup was restored."
        : null,
    };
  }
  if (result === "empty")
    return { status: "empty", snapshot: null, savedAt, notice: null };
  if (result === "storage_unavailable" || result === "storage_error") {
    return {
      status: "unavailable",
      snapshot: null,
      savedAt,
      notice:
        result === "storage_unavailable"
          ? "Local storage is unavailable. Your progress will not be saved."
          : "Could not read local storage. Your progress will not be saved.",
    };
  }
  const notice =
    result === "future_version"
      ? "This save is from a newer version of the game. The original save was kept."
      : result === "version_mismatch"
        ? "The save version is incompatible. A new run has started."
        : "The save is damaged. A new run has started.";
  return { status: "fallback_new", snapshot: null, savedAt, notice };
}

/** Exports the validated slot with its original timestamp, or 0 for an undated save. */
export function exportRunSave(
  storage: StorageLike | null,
  systems: Systems = getSystems(),
): ExportResult {
  const result = prepareRunExport(storage, systems);
  return result.ok ? result.json : result;
}

/** Validates a portable save before touching storage. */
export function importRunSave(
  storage: StorageLike | null,
  rawJson: string,
  systems: Systems = getSystems(),
  expectedSavedAt?: number | null,
  committed?: CommittedRunRevision,
): ImportResult {
  if (
    rawJson.length > MAX_IMPORT_BYTES ||
    // Each UTF-16 code unit contributes at most three UTF-8 bytes.
    (rawJson.length * 3 > MAX_IMPORT_BYTES &&
      new TextEncoder().encode(rawJson).length > MAX_IMPORT_BYTES)
  )
    return { ok: false, reason: "too_large" };

  const envelope = parseEnvelope(rawJson);
  if (!envelope.ok) return envelope;
  const parsed = parseSnapshot(envelope, systems);
  if (!parsed.ok) return parsed;
  capImportedMetaProgress(parsed.snapshot, loadMeta(storage));
  return saveRun(storage, parsed.snapshot, systems, expectedSavedAt, committed);
}

function isStale(
  observed: number | null | undefined,
  current: number | null,
  committed?: CommittedRunRevision,
): boolean {
  if (observed === undefined) return false;
  if (observed !== current) return true;
  if (!committed) return false;
  if (observed === null) return !committed.cleared;
  return committed.cleared
    ? observed <= committed.savedAt
    : observed < committed.savedAt;
}

/**
 * Backs up the last valid primary before replacing it. Pass the last observed
 * revision to reject changes made by another tab since the slots were read.
 */
export function saveRun(
  storage: StorageLike | null,
  state: RunState,
  systems: Systems = getSystems(),
  expectedSavedAt?: number | null,
  committed?: CommittedRunRevision,
): SaveResult {
  if (!storage) return { ok: false, reason: "storage_unavailable" };
  try {
    const { run, backup, primaryRaw, backupRaw, primary, secondary, savedAt } =
      readStoredSlots(storage);
    if (isFutureSlot(primary)) return { ok: false, reason: "future_version" };
    if (isStale(expectedSavedAt, savedAt, committed))
      return { ok: false, reason: "stale_tab" };

    const nextSavedAt = Math.max(
      Date.now(),
      (savedAt ?? -1) + 1,
      (committed?.savedAt ?? -1) + 1,
    );
    const encoded = encodeRun(state, nextSavedAt);
    if (
      primaryRaw !== null &&
      primaryRaw !== backupRaw &&
      primary?.ok &&
      !isFutureSlot(secondary) &&
      parseSnapshot(primary, systems).ok
    ) {
      storage.setItem(backup, primaryRaw);
    }
    storage.setItem(run, encoded);
    return { ok: true, savedAt: nextSavedAt };
  } catch {
    return { ok: false, reason: "storage_error" };
  }
}

/** Deletes both compatible run slots after a run ends. */
export function clearRun(
  storage: StorageLike | null,
  expectedSavedAt?: number | null,
  committed?: CommittedRunRevision,
): boolean {
  if (!storage) return false;
  try {
    const { run, backup, primary, secondary, savedAt } =
      readStoredSlots(storage);
    if (isStale(expectedSavedAt, savedAt, committed)) return false;
    if (isFutureSlot(primary) || isFutureSlot(secondary)) return false;
    storage.removeItem(run);
    storage.removeItem(backup);
    clearEnvelopeCache(storage);
    return true;
  } catch {
    return false;
  }
}
