import assert from "node:assert/strict";
import {
  MAX_IMPORT_BYTES,
  encounterProgressForSave,
  exportRunSave,
  importRunSave,
  loadRun,
  saveRun,
} from "@/core/save";
import { RUN_SCHEMA_VERSION } from "@/core/saveMigration";
import { it } from "./fixtures/it";
import {
  createMemoryStorage,
  createTestRun,
  getTestSystems,
} from "./fixtures/testFactories";

const sys = getTestSystems();
const { runKey, runBackupKey } = sys.data.balance.storage;

it("reuses parsed bytes without sharing loaded state or masking external slot edits", () => {
  const storage = createMemoryStorage();
  const run = createTestRun({ systems: sys, elapsedSec: 18 });
  const saved = saveRun(storage, run, sys);
  assert.ok(saved.ok);
  const good = storage.getItem(runKey)!;
  const first = loadRun(storage, sys);
  assert.ok(first.snapshot);
  first.snapshot.inventory.wood = 999;
  first.snapshot.hero.hp = 0;
  assert.equal(loadRun(storage, sys).snapshot?.hero.hp, run.hero.hp);
  assert.equal(
    loadRun(storage, sys).snapshot?.inventory.wood,
    run.inventory.wood,
  );

  storage.setItem(runBackupKey, good);
  storage.setItem(runKey, "{");
  assert.equal(loadRun(storage, sys).status, "recovered_backup");
  storage.setItem(
    runKey,
    JSON.stringify({ schemaVersion: RUN_SCHEMA_VERSION + 1 }),
  );
  const future = loadRun(storage, sys);
  assert.equal(future.snapshot, null);
  assert.match(future.notice ?? "", /newer version/);
  assert.deepEqual(saveRun(storage, run, sys, saved.savedAt), {
    ok: false,
    reason: "future_version",
  });
});

it("skips a duplicate backup write on a retry after a primary write fails", () => {
  const memory = createMemoryStorage();
  const run = createTestRun({ systems: sys });
  const first = saveRun(memory, run, sys);
  assert.ok(first.ok);
  const original = memory.getItem(runKey);
  const writes: string[] = [];
  let failPrimary = true;
  const storage = {
    ...memory,
    setItem(key: string, value: string) {
      writes.push(key);
      if (key === runKey && failPrimary) throw new Error("test write failure");
      memory.setItem(key, value);
    },
  };
  assert.deepEqual(saveRun(storage, run, sys, first.savedAt), {
    ok: false,
    reason: "storage_error",
  });
  assert.deepEqual(writes, [runBackupKey, runKey]);
  assert.equal(memory.getItem(runBackupKey), original);
  assert.equal(memory.getItem(runKey), original);

  writes.length = 0;
  failPrimary = false;
  assert.ok(saveRun(storage, run, sys, first.savedAt).ok);
  assert.deepEqual(writes, [runKey]);
  assert.equal(loadRun(storage, sys).status, "ok");
});

it("enforces the exact UTF-8 limit for a portable save containing Unicode", () => {
  const source = createMemoryStorage();
  assert.ok(saveRun(source, createTestRun({ systems: sys }), sys).ok);
  const raw = exportRunSave(source, sys);
  assert.equal(typeof raw, "string");
  if (typeof raw !== "string") throw Error("missing portable save");
  const start = raw.slice(0, -1) + ',"comment":"';
  const end = '"}';
  const room = MAX_IMPORT_BYTES - new TextEncoder().encode(start + end).length;
  const tag = "界😀";
  const content = tag.repeat(Math.floor(room / 7)) + " ".repeat(room % 7);
  assert.ok(
    importRunSave(createMemoryStorage(), start + content + end, sys).ok,
  );
  assert.deepEqual(importRunSave(null, start + content + " " + end, sys), {
    ok: false,
    reason: "too_large",
  });
});

it("keeps encounter discovery and completion order and drops unknown or invalid entries", () => {
  assert.deepEqual(
    encounterProgressForSave({
      discovered: ["grove@1,2", "cave@-4,5", "grove@1,2", "UPPER@1,2", 2],
      spent: ["cave@-4,5", "unknown@1,2", "grove@1,2", "cave@-4,5"],
    }),
    {
      discovered: ["grove@1,2", "cave@-4,5"],
      spent: ["cave@-4,5", "grove@1,2"],
    },
  );
});
