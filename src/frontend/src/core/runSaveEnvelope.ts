import {
  contractArchive,
  restoreDifficultyContracts,
} from "@/systems/combat/difficultyContracts";
import { playtestSaveGeneration } from "./playtestSaveScope";
import { saveChecksum, saveReplacer, serializeWorld } from "./rleSaveCodec";
import {
  RUN_SCHEMA_VERSION,
  SnapshotError,
  isRecord,
  readRunVersion,
} from "./saveMigration";
import { sanitizeRunState } from "./snapshot";
import type { RunState, Systems } from "./types";

export type ParseEnvelope =
  | {
      ok: true;
      state: Record<string, unknown>;
      savedAt?: number;
      difficultyContracts?: unknown;
    }
  | { ok: false; reason: string };

export function parseEnvelope(raw: string): ParseEnvelope {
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
    if (
      envelope.checksum !== undefined &&
      envelope.checksum !==
        saveChecksum([envelope.state, envelope.difficultyContracts])
    )
      return { ok: false, reason: "checksum_mismatch" };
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

export function parseSnapshot(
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

export function isFutureSlot(slot: ParseEnvelope | null): boolean {
  return slot !== null && !slot.ok && slot.reason === "future_version";
}

export function encodeRun(
  state: RunState,
  savedAt: number,
  portable = false,
): string {
  const { elements, ...dynamic } = state;
  const snapshot = serializeWorld(dynamic, elements.saveLayers());
  const contracts = contractArchive(state);
  return JSON.stringify(
    {
      schemaVersion: RUN_SCHEMA_VERSION,
      savedAt,
      playtestGeneration: playtestSaveGeneration ?? undefined,
      state: snapshot,
      difficultyContracts: contracts,
      ...(portable && { checksum: saveChecksum([snapshot, contracts]) }),
    },
    saveReplacer,
  );
}
