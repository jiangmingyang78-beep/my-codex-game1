import { scopedSaveKey } from "@/core/saveMigration";
import { id, integer, sameData } from "@/timeline/records";
import type {
  LockPort,
  StoragePort,
  WorldCheckpoint,
} from "@/timeline/storagePort";
import type { DeviceProgress } from "@/timeline/types";
import { decode, encode } from "./checkpoint";

export const databaseName = scopedSaveKey("emberwood:timeline:v1");
const store = "worlds";

function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(databaseName, 1);
    let blocked = false;
    req.onupgradeneeded = () => {
      req.result.createObjectStore(store);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => {
      blocked = true;
      reject(new Error("timeline database blocked"));
    };
    req.onsuccess = () => {
      const db = req.result;
      if (blocked) return db.close();
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

// Keep the read, revision check and replacement in one serializable transaction.
// Never await a promise between IDB requests. A successful put can still roll back.
async function transact<T>(
  worldId: string,
  write: boolean,
  work: (row: unknown, table: IDBObjectStore) => T,
) {
  id(worldId);
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = write
        ? db.transaction(store, "readwrite", { durability: "strict" })
        : db.transaction(store, "readonly");
      let result: T;
      let failure: unknown;
      tx.onabort = () =>
        reject(failure ?? tx.error ?? new Error("timeline write aborted"));
      tx.oncomplete = () => resolve(result);
      const table = tx.objectStore(store);
      const get = table.get(worldId);
      get.onsuccess = () => {
        try {
          result = work(get.result, table);
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
    });
  } finally {
    db.close();
  }
}

export function browserStorage(device: DeviceProgress): StoragePort {
  return {
    read(worldId) {
      return transact(worldId, false, (raw) =>
        raw === undefined ? null : decode(worldId, raw, device),
      );
    },
    async compareAndSwap(worldId, expected, next: WorldCheckpoint) {
      if (expected !== null) integer(expected);
      if (next.revision !== (expected ?? 0) + 1)
        throw new Error("invalid revision");
      const encoded = encode(next);
      const checked = decode(worldId, encoded, device);
      return transact(worldId, true, (raw, table) => {
        const current = raw === undefined ? null : decode(worldId, raw, device);
        if ((current?.revision ?? null) !== expected) return false;
        if (current) {
          const old = current.machine.journal.events;
          const events = checked.machine.journal.events;
          if (
            old.length > events.length ||
            old.some((e, i) => !sameData(e, events[i]))
          )
            throw new Error("timeline history rewrite");
        }
        table.put(encoded, worldId);
        return true;
      });
    },
  };
}

export const browserLocks: LockPort = {
  async withWorldLock(worldId, work) {
    id(worldId);
    if (!navigator.locks) throw new Error("timeline requires Web Locks");
    return navigator.locks.request(
      `${databaseName}:${worldId}`,
      { mode: "exclusive" },
      () => work(),
    );
  },
};
