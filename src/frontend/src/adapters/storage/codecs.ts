import { encodeRun, parseEnvelope, parseSnapshot } from "@/core/runArchive";
import { MAX_IMPORT_BYTES } from "@/core/runSaveEnvelope";
import {
  RUN_SCHEMA_VERSION,
  playtestSaveGeneration,
} from "@/core/saveMigration";
import {
  exportSurvivalFile,
  parseSurvivalFile,
} from "@/core/survivalSaveTransfer";
import type { Systems } from "@/core/types";
import { parseForestSave } from "@/features/forestEdge/sim/save";
import type { createSaveCodec } from "@/survival/saveCodec.js";

export const versions = {
  adventure: RUN_SCHEMA_VERSION,
  survival: 8,
  forest: 1,
} as const;
export type Shard = keyof typeof versions;
export type Codecs = Record<
  Shard,
  (raw: string, importing?: boolean) => string
>;

// Use the same content registry and generation rules as the live modes.
// Only the import boundary upgrades an older payload. Native cold data stays intact.
export function shardCodecs(
  systems: Systems,
  codec: ReturnType<typeof createSaveCodec>,
): Codecs {
  return {
    adventure(raw, importing = false) {
      if (
        raw.length > MAX_IMPORT_BYTES ||
        (raw.length * 3 > MAX_IMPORT_BYTES &&
          new TextEncoder().encode(raw).length > MAX_IMPORT_BYTES)
      )
        throw new Error("too_large");
      const envelope = parseEnvelope(raw);
      if (!envelope.ok) throw new Error(envelope.reason);
      // A file cannot claim device rewards. Keep internal checkpoints during
      // transfers, but never let an imported cursor affect transaction identity.
      const run = parseSnapshot(envelope, systems, {
        includeMetaProgress: !importing,
      });
      if (!run.ok) throw new Error(run.reason);
      return encodeRun(run.snapshot, envelope.savedAt ?? 0, true);
    },
    survival(raw) {
      const { payload } = parseSurvivalFile(raw, playtestSaveGeneration);
      const hydrated = codec.hydrateLoadedSave(structuredClone(payload));
      if (!hydrated || hydrated.version !== versions.survival)
        throw new Error("invalid survival");
      if (payload.version === versions.survival) return JSON.stringify(payload);
      const migrated = {
        ...payload,
        version: versions.survival,
        survival: codec.convertSurvivalSave(hydrated.survival, true),
      };
      if (!codec.hydrateLoadedSave(structuredClone(migrated)))
        throw new Error("invalid migration");
      return JSON.stringify(migrated);
    },
    forest(raw) {
      const forest = parseForestSave(JSON.parse(raw));
      if (!forest) throw new Error("invalid forest");
      return JSON.stringify(forest);
    },
  };
}
export function portable(shard: Shard, raw: string) {
  return shard === "survival"
    ? exportSurvivalFile(JSON.parse(raw), playtestSaveGeneration)
    : raw;
}
