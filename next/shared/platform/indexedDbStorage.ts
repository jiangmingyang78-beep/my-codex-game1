import type { StoragePort, StoredRecord } from "../contracts";

const DATABASE = "emberwood:next";
const STORE = "records";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    let blocked = false;
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onblocked = () => {
      blocked = true;
      reject(new Error("the save database is blocked by another tab"));
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      if (blocked) database.close();
      else resolve(database);
    };
  });
}

/** Runs one transaction and resolves with `result()` only after it has committed. */
async function transact<T>(
  mode: IDBTransactionMode,
  body: (store: IDBObjectStore) => () => T,
): Promise<T> {
  const database = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const result = body(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(result());
      transaction.onabort = () => reject(transaction.error ?? new Error("the save was aborted"));
    });
  } finally {
    database.close();
  }
}

export function createIndexedDbStorage(): StoragePort {
  return {
    read(key) {
      return transact("readonly", (store) => {
        const request = store.get(key);
        return () => (request.result as StoredRecord | undefined) ?? null;
      });
    },
    write(key, text, expectedRev) {
      return transact("readwrite", (store) => {
        let outcome: "ok" | "stale" = "stale";
        const request = store.get(key);
        request.onsuccess = () => {
          const rev = (request.result as StoredRecord | undefined)?.rev ?? null;
          if (rev !== expectedRev) return;
          store.put({ rev: (rev ?? 0) + 1, text } satisfies StoredRecord, key);
          outcome = "ok";
        };
        return () => outcome;
      });
    },
  };
}
