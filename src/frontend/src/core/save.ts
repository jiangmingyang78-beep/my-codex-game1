import {
  contractArchive,
  restoreDifficultyContracts,
} from "@/systems/combat/difficultyContracts";
import { loadGameData } from "./gameData";
import { playtestSaveGeneration } from "./playtestSaveScope";
import {
  RUN_SCHEMA_VERSION,
  SnapshotError,
  isRecord,
  readRunVersion,
} from "./saveMigration";
import { sanitizeRunState } from "./snapshot";
import type { StorageLike } from "./storage";
import { getSystems } from "./systems";
import type { RunState, Systems } from "./types";

export type LoadStatus =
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

export const MAX_IMPORT_BYTES = 512 * 1024;

function keys() {
  const { storage } = loadGameData().balance;
  return { run: storage.runKey, backup: storage.runBackupKey };
}

type ParseEnvelope =
  | {
      ok: true;
      state: Record<string, unknown>;
      savedAt?: number;
      difficultyContracts?: unknown;
    }
  | { ok: false; reason: string };

function parseEnvelope(raw: string): ParseEnvelope {
  let envelope: unknown;
  try {
    envelope = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "corrupt_json" };
  }
  if (!isRecord(envelope)) return { ok: false, reason: "invalid_root" };
  if (envelope.playtestGeneration !== (playtestSaveGeneration ?? undefined))
    return { ok: false, reason: "save_scope" };
  const savedAt =
    typeof envelope.savedAt === "number" && Number.isFinite(envelope.savedAt)
      ? envelope.savedAt
      : undefined;
  try {
    const envelopeVersion = readRunVersion(envelope.schemaVersion);
    if (
      playtestSaveGeneration !== null &&
      envelopeVersion !== RUN_SCHEMA_VERSION
    )
      return { ok: false, reason: "version_mismatch" };
    if (!Object.hasOwn(envelope, "state"))
      return { ok: true, state: envelope, savedAt };
    if (!isRecord(envelope.state)) return { ok: false, reason: "invalid_root" };
    const version = readRunVersion(
      envelope.state.schemaVersion ?? envelope.schemaVersion,
    );
    if (envelope.schemaVersion !== undefined && envelopeVersion !== version)
      return { ok: false, reason: "version_mismatch" };
    return {
      ok: true,
      state: { ...envelope.state, schemaVersion: version },
      savedAt,
      difficultyContracts: envelope.difficultyContracts,
    };
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof SnapshotError ? error.reason : "invalid_root",
    };
  }
}

function parseSnapshot(
  envelope: Extract<ParseEnvelope, { ok: true }>,
  systems: Systems,
): { ok: true; snapshot: RunState } | { ok: false; reason: string } {
  try {
    const snapshot = sanitizeRunState(envelope.state, systems);
    restoreDifficultyContracts(
      snapshot,
      systems.data.difficultyContracts,
      envelope.difficultyContracts,
    );
    return { ok: true, snapshot };
  } catch (error) {
    return {
      ok: false,
      reason:
        error instanceof SnapshotError ? error.reason : "invalid_snapshot",
    };
  }
}

function isFutureSlot(slot: ParseEnvelope | null): boolean {
  return slot !== null && !slot.ok && slot.reason === "future_version";
}

function encodeRun(state: RunState, savedAt: number): string {
  return JSON.stringify(
    {
      schemaVersion: RUN_SCHEMA_VERSION,
      savedAt,
      playtestGeneration: playtestSaveGeneration ?? undefined,
      state,
      difficultyContracts: contractArchive(state),
    },
    (_key, value) => (value instanceof Set ? [...value] : value),
  );
}

interface ParsedSlot {
  raw: string;
  envelope: ParseEnvelope;
}

// Keep at most the two current envelopes per storage. Runtime snapshots are
// always rebuilt so changes to a loaded run cannot reach the cached JSON.
const storedEnvelopes = new WeakMap<
  StorageLike,
  { primary: ParsedSlot | null; secondary: ParsedSlot | null }
>();

function parseStoredSlot(
  raw: string | null,
  cached: ParsedSlot | null | undefined,
  other: ParsedSlot | null | undefined,
): ParsedSlot | null {
  if (raw === null) return null;
  if (raw === cached?.raw) return cached;
  if (raw === other?.raw) return other;
  return { raw, envelope: parseEnvelope(raw) };
}

function readStoredSlots(storage: StorageLike) {
  const { run, backup } = keys();
  const primaryRaw = storage.getItem(run);
  const backupRaw = storage.getItem(backup);
  const cached = storedEnvelopes.get(storage);
  const primarySlot = parseStoredSlot(
    primaryRaw,
    cached?.primary,
    cached?.secondary,
  );
  const backupSlot =
    backupRaw === primaryRaw
      ? primarySlot
      : parseStoredSlot(backupRaw, cached?.secondary, cached?.primary);
  // Large legacy slots still load through the usual validator.
  storedEnvelopes.set(storage, {
    primary:
      primarySlot && primarySlot.raw.length <= MAX_IMPORT_BYTES
        ? primarySlot
        : null,
    secondary:
      backupSlot && backupSlot.raw.length <= MAX_IMPORT_BYTES
        ? backupSlot
        : null,
  });
  const primary = primarySlot?.envelope ?? null;
  const secondary = backupSlot?.envelope ?? null;
  const savedAt =
    primary || secondary
      ? Math.max(
          primary?.ok ? (primary.savedAt ?? 0) : 0,
          secondary?.ok ? (secondary.savedAt ?? 0) : 0,
        )
      : null;
  return { run, backup, primaryRaw, backupRaw, primary, secondary, savedAt };
}

type ReadResult = {
  savedAt: number | null;
  result:
    | ReadFailure
    | { snapshot: RunState; snapshotSavedAt: number; fromBackup: boolean };
};

function readSlots(storage: StorageLike | null, systems: Systems): ReadResult {
  if (!storage) return { savedAt: null, result: "storage_unavailable" };
  let slots: ReturnType<typeof readStoredSlots>;
  try {
    slots = readStoredSlots(storage);
  } catch {
    return { savedAt: null, result: "storage_error" };
  }
  const { primary, secondary, savedAt } = slots;
  if (savedAt === null) return { savedAt, result: "empty" };
  let reason = "invalid_save";
  for (const [envelope, fromBackup] of [
    [primary, false],
    [secondary, true],
  ] as const) {
    if (!envelope) continue;
    if (!envelope.ok) {
      if (envelope.reason === "future_version")
        return { savedAt, result: "future_version" };
      if (!fromBackup) reason = envelope.reason;
      continue;
    }
    const parsed = parseSnapshot(envelope, systems);
    if (parsed.ok) {
      return {
        savedAt,
        result: {
          snapshot: parsed.snapshot,
          snapshotSavedAt: envelope.savedAt ?? 0,
          fromBackup,
        },
      };
    }
    if (parsed.reason === "future_version")
      return { savedAt, result: "future_version" };
    if (!fromBackup) reason = parsed.reason;
  }
  return {
    savedAt,
    result: reason === "version_mismatch" ? reason : "invalid_save",
  };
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
  const { result } = readSlots(storage, systems);
  return typeof result === "string"
    ? { ok: false, reason: result }
    : encodeRun(result.snapshot, result.snapshotSavedAt);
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
    storedEnvelopes.delete(storage);
    return true;
  } catch {
    return false;
  }
}

const encounterIdPattern = /^[a-z][a-z0-9_]*@-?\d+,-?\d+$/;

function encounterIds(
  list: unknown,
  discovered?: ReadonlySet<string>,
): Set<string> {
  const ids = new Set<string>();
  if (!Array.isArray(list)) return ids;
  for (const id of list) {
    if (
      typeof id === "string" &&
      (discovered ? discovered.has(id) : encounterIdPattern.test(id))
    ) {
      ids.add(id);
    }
  }
  return ids;
}

/** Survival worlds have independent slots. Both directions use the same JSON-safe representation. */
export function encounterProgressForSave(
  value: unknown,
): import("../systems/survival/landmarks").EncounterProgress {
  const data = isRecord(value) ? value : {};
  const discovered = encounterIds(data.discovered);
  return {
    discovered: [...discovered],
    spent: [...encounterIds(data.spent, discovered)],
  };
}
