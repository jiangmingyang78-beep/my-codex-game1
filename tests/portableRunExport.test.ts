import assert from "node:assert/strict";
import test from "node:test";
import { prepareRunExport } from "@/core/portableRunExport";
import { encodeRun } from "@/core/runSaveEnvelope";
import { exportRunSave, importRunSave, loadRun } from "@/core/save";
import {
  createMemoryStorage,
  createTestRun,
  getTestSystems,
} from "./fixtures/testFactories";

test("Portable export retains the selected slot's origin, progress and original timestamp", () => {
  const sys = getTestSystems();
  const { runKey, runBackupKey } = sys.data.balance.storage;
  const memory = createMemoryStorage();
  const checkpoint = (elapsedSec: number, at: number) =>
    encodeRun(createTestRun({ systems: sys, elapsedSec }), at, true);
  const primary = checkpoint(90, 2000);
  const backup = checkpoint(20, 1000);
  const invalid = primary.replace('"elapsedSec":90', '"elapsedSec":91');
  assert.notEqual(invalid, primary);
  memory.setItem(runBackupKey, backup);
  for (const [raw, at, elapsedSec, fromBackup] of [
    [primary, 2000, 90, false],
    [invalid, 1000, 20, true],
  ] as const) {
    memory.setItem(runKey, raw);
    const exported = prepareRunExport(memory, sys);
    assert.ok(exported.ok);
    assert.equal(exported.fromBackup, fromBackup);
    assert.equal(exportRunSave(memory, sys), exported.json);
    const file = JSON.parse(exported.json);
    assert.equal(file.savedAt, at);
    assert.equal(file.state.elapsedSec, elapsedSec);
    const destination = createMemoryStorage();
    assert.equal(importRunSave(destination, exported.json, sys).ok, true);
    assert.equal(loadRun(destination, sys).snapshot?.elapsedSec, elapsedSec);
    assert.equal(memory.getItem(runKey), raw);
    assert.equal(memory.getItem(runBackupKey), backup);
  }
});
