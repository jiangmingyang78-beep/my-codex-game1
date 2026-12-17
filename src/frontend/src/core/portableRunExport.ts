import { encodeRun, readSlots } from "./runSaveEnvelope";
import type { StorageLike } from "./storage";
import { getSystems } from "./systems";
import type { Systems } from "./types";

/** Keep the source receipt and the exported bytes tied to one validated read. */
export function prepareRunExport(
  storage: StorageLike | null,
  systems: Systems = getSystems(),
) {
  const { result } = readSlots(storage, systems);
  return typeof result === "string"
    ? { ok: false as const, reason: result }
    : {
        ok: true as const,
        json: encodeRun(
          result.snapshot,
          result.snapshotSavedAt,
          true,
          undefined,
          {
            countersOnly: true,
          },
        ),
        fromBackup: result.fromBackup,
      };
}
