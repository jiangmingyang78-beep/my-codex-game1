import { loadGameData } from "./gameData";
import { type ParseEnvelope, parseEnvelope, parseSnapshot } from "./runArchive";
import type { StorageLike } from "./storage";
import type { RunState, Systems } from "./types";

export {
  encodeRun,
  parseEnvelope,
  parseSnapshot,
  type ParseEnvelope,
} from "./runArchive";
export const MAX_IMPORT_BYTES = 512 * 1024;
export function isFutureSlot(slot: ParseEnvelope | null): boolean {
  return slot !== null && !slot.ok && slot.reason === "future_version";
}

type ReadFailure =
  | "storage_unavailable"
  | "storage_error"
  | "empty"
  | "invalid_save"
  | "version_mismatch"
  | "future_version";

function keys() {
  const { storage } = loadGameData().balance;
  return { run: storage.runKey, backup: storage.runBackupKey };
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

export function readStoredSlots(storage: StorageLike) {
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

export function readSlots(
  storage: StorageLike | null,
  systems: Systems,
): ReadResult {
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
    const parsed = envelope.ok ? parseSnapshot(envelope, systems) : envelope;
    if (parsed.ok) {
      return {
        savedAt,
        result: {
          snapshot: parsed.snapshot,
          snapshotSavedAt: envelope.ok ? (envelope.savedAt ?? 0) : 0,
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

export function clearEnvelopeCache(storage: StorageLike): void {
  storedEnvelopes.delete(storage);
}
