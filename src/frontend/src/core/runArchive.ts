import {
  contractArchive,
  restoreDifficultyContracts,
} from "@/systems/combat/difficultyContracts";
import { simFeatures } from "./features/featureRegistry";
import { metaRunCheckpoint, restoreMetaRunCheckpoint } from "./metaRunProgress";
import { saveChecksum, saveReplacer, serializeWorld } from "./rleSaveCodec";
import { serializeRngStreams } from "./rngStreams";
import {
  RUN_SCHEMA_VERSION,
  SnapshotError,
  isRecord,
  playtestSaveGeneration,
  readRunVersion,
} from "./saveMigration";
import { sanitizeRunState } from "./snapshot";
import { systemsForArena } from "./systems";
import type { RunState, Systems } from "./types";

export type ParseEnvelope =
  | {
      ok: true;
      state: Record<string, unknown>;
      savedAt?: number;
      difficultyContracts?: unknown;
      slices?: Record<string, unknown>;
    }
  | { ok: false; reason: string };

// Ink was the original top-level slice. New features share the extension record.
function featureArchive(slices: Readonly<Record<string, unknown>>) {
  const { ink, ...other } = slices;
  const featureSlices = Object.keys(other).length ? other : undefined;
  return {
    ink,
    featureSlices,
    checksumParts: [
      ...(ink === undefined ? [] : [ink]),
      ...(featureSlices === undefined ? [] : [featureSlices]),
    ],
  };
}

export function parseEnvelope(
  raw: string,
  generation = playtestSaveGeneration,
): ParseEnvelope {
  let envelope: unknown;
  try {
    envelope = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "corrupt_json" };
  }
  if (!isRecord(envelope)) return { ok: false, reason: "invalid_root" };
  if (envelope.playtestGeneration !== (generation ?? undefined))
    return { ok: false, reason: "save_scope" };
  const savedAt =
    typeof envelope.savedAt === "number" && Number.isFinite(envelope.savedAt)
      ? envelope.savedAt
      : undefined;
  try {
    const envelopeVersion = readRunVersion(envelope.schemaVersion);
    if (generation !== null && envelopeVersion !== RUN_SCHEMA_VERSION)
      return { ok: false, reason: "version_mismatch" };
    if (!Object.hasOwn(envelope, "state"))
      return { ok: true, state: envelope, savedAt };
    if (!isRecord(envelope.state)) return { ok: false, reason: "invalid_root" };
    const version = readRunVersion(
      envelope.state.schemaVersion ?? envelope.schemaVersion,
    );
    if (envelope.schemaVersion !== undefined && envelopeVersion !== version)
      return { ok: false, reason: "version_mismatch" };
    const slices = {
      ...(isRecord(envelope.featureSlices) ? envelope.featureSlices : {}),
      ...(envelope.ink === undefined ? {} : { ink: envelope.ink }),
    };
    const feature = featureArchive(slices);
    if (
      envelope.checksum !== undefined &&
      envelope.checksum !==
        saveChecksum([
          envelope.state,
          envelope.difficultyContracts,
          ...feature.checksumParts,
        ])
    )
      return { ok: false, reason: "checksum_mismatch" };
    return {
      ok: true,
      state: { ...envelope.state, schemaVersion: version },
      savedAt,
      difficultyContracts: envelope.difficultyContracts,
      slices,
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
  { includeMetaProgress = true } = {},
): { ok: true; snapshot: RunState } | { ok: false; reason: string } {
  try {
    const snapshot = sanitizeRunState(envelope.state, systems);
    if (includeMetaProgress)
      restoreMetaRunCheckpoint(snapshot, envelope.state.metaRunProgress);
    restoreDifficultyContracts(
      snapshot,
      systems.data.difficultyContracts,
      envelope.difficultyContracts,
    );
    simFeatures.deserialize(
      snapshot,
      systemsForArena(systems, snapshot.arenaSeed),
      envelope.slices ?? {},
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

export function encodeRun(
  state: RunState,
  savedAt: number,
  portable = false,
  generation = playtestSaveGeneration,
  { includeMetaProgress = true, countersOnly = false } = {},
): string {
  const { elements, ...dynamic } = state;
  const progress = includeMetaProgress ? metaRunCheckpoint(state) : undefined;
  const metaRunProgress =
    progress &&
    (countersOnly
      ? { kills: progress.kills, consumables: progress.consumables }
      : progress);
  const snapshot = serializeWorld(
    {
      ...dynamic,
      rngStreams: serializeRngStreams(state),
      metaRunProgress,
    },
    elements.saveLayers(),
  );
  const contracts = contractArchive(state);
  const { ink, featureSlices, checksumParts } = featureArchive(
    simFeatures.serialize(state),
  );
  return JSON.stringify(
    {
      schemaVersion: RUN_SCHEMA_VERSION,
      savedAt,
      playtestGeneration: generation ?? undefined,
      state: snapshot,
      difficultyContracts: contracts,
      ink,
      featureSlices,
      ...(portable && {
        checksum: saveChecksum([snapshot, contracts, ...checksumParts]),
      }),
    },
    saveReplacer,
  );
}
