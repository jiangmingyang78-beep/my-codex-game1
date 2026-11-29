import {
  type CommittedRunRevision,
  type StorageLike,
  loadGameData,
} from "@/core";
import { openRevisionFile } from "./runRevisionFile";
import {
  type RevisionStore,
  type RunRevisionRecord,
  applyRunJournal,
  stageRunSlots,
} from "./runSaveJournal";

const revisionStore = "revisions";
const revisionCache = "emberwood-adventure-revisions";
let database: Promise<IDBDatabase> | undefined;

function openDatabase(): Promise<IDBDatabase> {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("emberwood-adventure-writes", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore(revisionStore);
    request.onsuccess = () => {
      request.result.onversionchange = () => {
        request.result.close();
        database = undefined;
      };
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    database = undefined;
    throw error;
  });
  return database;
}

type Mutation =
  | { ok: true; savedAt: number }
  | { ok: true; savedAt: null; clearedThrough: number | null }
  | { ok: false };

type Write<T> = (committed?: CommittedRunRevision) => T;
type StorageWrite<T> = (
  storage: StorageLike | null,
  committed?: CommittedRunRevision,
) => T;
type Outcome<T> = { result: T; revision?: CommittedRunRevision };

function latestRevision(
  first?: RunRevisionRecord,
  second?: RunRevisionRecord,
): RunRevisionRecord | undefined {
  if (!second) return first;
  if (!first || second.savedAt > first.savedAt) return second;
  return second.savedAt === first.savedAt && second.pending ? second : first;
}

function runWrite<T extends Mutation>(
  write: Write<T>,
  committed?: CommittedRunRevision,
): Outcome<T> {
  const result = write(committed);
  if (!result.ok) return { result };
  return {
    result,
    revision: {
      savedAt:
        result.savedAt === null
          ? Math.max(
              Date.now(),
              (committed?.savedAt ?? -1) + 1,
              (result.clearedThrough ?? -1) + 1,
            )
          : result.savedAt,
      cleared: result.savedAt === null,
    },
  };
}

function writeWithDatabase<T extends Mutation>(
  db: IDBDatabase,
  key: string,
  write: Write<T>,
  cached?: CommittedRunRevision,
): Promise<Outcome<T>> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(revisionStore, "readwrite");
    const store = transaction.objectStore(revisionStore);
    const request = store.get(key);
    let outcome: Outcome<T>;
    request.onsuccess = () => {
      const previous = request.result as CommittedRunRevision | undefined;
      // A tab where IndexedDB was unavailable may have committed to another store.
      const committed = latestRevision(previous, cached);
      outcome = runWrite(write, committed);
      if (outcome.revision) store.put(outcome.revision, key);
    };
    transaction.oncomplete = () => resolve(outcome);
    transaction.onabort = () => reject(transaction.error);
  });
}

async function openRevisionCache(
  key: string,
  create: boolean,
): Promise<RevisionStore | undefined> {
  try {
    if (!create && !(await caches.has(revisionCache))) return undefined;
    const cache = await caches.open(revisionCache);
    const url = new URL(
      `/__emberwood/save-revisions/${encodeURIComponent(key)}`,
      location.origin,
    );
    const response = await cache.match(url);
    const revision = response
      ? ((await response.json()) as RunRevisionRecord)
      : undefined;
    return {
      revision,
      publish(value) {
        return value
          ? cache.put(url, Response.json(value))
          : cache.delete(url).then(() => {});
      },
    };
  } catch {
    return undefined;
  }
}

async function openMirrors(
  key: string,
  create = true,
): Promise<RevisionStore[]> {
  const stores = await Promise.all([
    openRevisionCache(key, create),
    openRevisionFile(key, create),
  ]);
  return stores.filter((store) => store !== undefined);
}

function readDatabaseRevision(
  db: IDBDatabase,
  key: string,
): Promise<CommittedRunRevision | undefined> {
  return new Promise((resolve, reject) => {
    const request = db
      .transaction(revisionStore)
      .objectStore(revisionStore)
      .get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function saveSlotKeys(key: string): readonly string[] {
  return [key, loadGameData().balance.storage.runBackupKey];
}

async function recoverPending(
  storage: StorageLike | null,
  key: string,
  stores: RevisionStore[],
  db?: IDBDatabase,
): Promise<CommittedRunRevision | undefined> {
  let record = stores.reduce<RunRevisionRecord | undefined>(
    (latest, store) => latestRevision(latest, store.revision),
    undefined,
  );
  if (!record?.pending) return record;
  if (db) record = latestRevision(record, await readDatabaseRevision(db, key));
  if (!record?.pending) return record;
  if (!storage)
    throw new Error("Adventure save slots unavailable during recovery");

  applyRunJournal(storage, record.pending, saveSlotKeys(key));
  const committed = { savedAt: record.savedAt, cleared: record.cleared };
  await Promise.allSettled(stores.map((store) => store.publish(committed)));
  return committed;
}

/** Completes an interrupted fallback write before the title opens the saved run. */
export async function recoverRunSave(
  storage: StorageLike | null,
): Promise<void> {
  const key = loadGameData().balance.storage.runKey;
  if (!navigator.locks || !storage) return;
  await navigator.locks.request(key, async () => {
    const stores = await openMirrors(key, false);
    if (stores.some((store) => store.revision?.pending)) {
      const db = await openDatabase().catch(() => undefined);
      await recoverPending(storage, key, stores, db);
    }
  });
}

async function writeWithoutDatabase<T extends Mutation>(
  key: string,
  storage: StorageLike | null,
  write: StorageWrite<T>,
  stores: RevisionStore[],
  committed?: CommittedRunRevision,
): Promise<T> {
  if (stores.length === 0)
    throw new Error("Adventure revision storage unavailable");
  if (!storage) return write(null, committed);

  // Compute the write in memory so a denied revision update leaves both slots untouched.
  const { staged, changes } = stageRunSlots(storage);
  const { result, revision } = runWrite(
    (previous) => write(staged, previous),
    committed,
  );
  if (!revision) return result;

  const pending = { ...revision, pending: [...changes.values()] };
  const published = await Promise.allSettled(
    stores.map((store) => store.publish(pending)),
  );
  if (published.some(({ status }) => status === "rejected")) {
    await Promise.allSettled(
      stores.map((store, index) =>
        published[index].status === "fulfilled"
          ? store.publish(store.revision)
          : undefined,
      ),
    );
    throw new Error("Could not publish the Adventure save revision");
  }

  // If interrupted here, the published changes remain available for recovery.
  applyRunJournal(storage, pending.pending, saveSlotKeys(key));
  await Promise.allSettled(stores.map((store) => store.publish(revision)));
  return result;
}

/** Coordinates the save independently of cached localStorage reads. */
export async function withRunSaveLock<T extends Mutation>(
  storage: StorageLike | null,
  write: StorageWrite<T>,
): Promise<T> {
  const key = loadGameData().balance.storage.runKey;
  const locks = navigator.locks;
  const commit = async (): Promise<T> => {
    const [stores, db] = await Promise.all([
      locks ? openMirrors(key) : [],
      openDatabase().catch(() => undefined),
    ]);
    const committed = await recoverPending(storage, key, stores, db);
    if (!db)
      return writeWithoutDatabase(key, storage, write, stores, committed);
    const outcome = await writeWithDatabase(
      db,
      key,
      (previous) => write(storage, previous),
      committed,
    );
    if (outcome.revision) {
      const revision = outcome.revision;
      await Promise.allSettled(stores.map((store) => store.publish(revision)));
    }
    return outcome.result;
  };
  return locks ? locks.request(key, commit) : commit();
}
