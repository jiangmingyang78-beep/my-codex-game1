import type { StoragePort, StoredRecord } from "../contracts";

export function createMemoryStorage(): StoragePort {
  const records = new Map<string, StoredRecord>();
  return {
    async read(key) {
      return records.get(key) ?? null;
    },
    async write(key, text, expectedRev) {
      const rev = records.get(key)?.rev ?? null;
      if (rev !== expectedRev) return "stale";
      records.set(key, Object.freeze({ rev: (rev ?? 0) + 1, text }));
      return "ok";
    },
  };
}
