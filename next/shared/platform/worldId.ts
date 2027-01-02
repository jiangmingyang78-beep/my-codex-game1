import { STORAGE_PREFIX, type StoragePort } from "../contracts";
import { isWorldId } from "../chronicle/validate";

export const WORLD_KEY = `${STORAGE_PREFIX}world`;

export type WorldIdResult =
  | { ok: true; worldId: string }
  | { ok: false; reason: "invalid" | "unavailable"; detail: string };

function randomWorldId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * The stored world ID from `emberwood:next:world`, or a new one of 32
 * random hexadecimal characters stored through the StoragePort. A
 * stored value that is not a valid ID is reported and left unchanged;
 * nothing is overwritten. If another tab stores an ID first, that ID
 * is read back and used.
 */
export async function getWorldId(
  storage: StoragePort,
  makeId: () => string = randomWorldId,
): Promise<WorldIdResult> {
  for (let attempt = 0; attempt < 4; attempt++) {
    let record;
    try {
      record = await storage.read(WORLD_KEY);
    } catch (error) {
      return { ok: false, reason: "unavailable", detail: String(error) };
    }
    if (record !== null) {
      if (isWorldId(record.text)) return { ok: true, worldId: record.text };
      return {
        ok: false,
        reason: "invalid",
        detail: "the stored world ID is not a valid ID",
      };
    }
    let worldId: string;
    try {
      worldId = makeId();
    } catch (error) {
      // e.g. crypto.getRandomValues outside a secure context.
      return { ok: false, reason: "unavailable", detail: String(error) };
    }
    if (!isWorldId(worldId)) {
      return { ok: false, reason: "unavailable", detail: "could not make a world ID" };
    }
    try {
      const outcome = await storage.write(WORLD_KEY, worldId, null);
      if (outcome === "ok") return { ok: true, worldId };
    } catch (error) {
      return { ok: false, reason: "unavailable", detail: String(error) };
    }
    // Another tab wrote first: read its ID back on the next pass.
  }
  return { ok: false, reason: "unavailable", detail: "another tab kept writing first" };
}
