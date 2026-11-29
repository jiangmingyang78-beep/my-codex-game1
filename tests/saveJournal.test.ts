import assert from "node:assert/strict";
import { test } from "node:test";
import { createMemoryStorage } from "@/core/storage";
import { applyRunJournal, stageRunSlots } from "@/game/session/runSaveJournal";

test("replays an interrupted slot update after its backup has already landed", () => {
  const storage = createMemoryStorage({ primary: "old", backup: "older" });
  const { staged, changes } = stageRunSlots(storage);
  staged.setItem("backup", "old");
  staged.setItem("primary", "new");
  assert.equal(storage.getItem("primary"), "old");
  assert.equal(storage.getItem("backup"), "older");

  storage.setItem("backup", "old");
  const pending = [...changes.values()];
  applyRunJournal(storage, pending, ["primary", "backup"]);
  applyRunJournal(storage, pending, ["primary", "backup"]);
  assert.equal(storage.getItem("primary"), "new");
  assert.equal(storage.getItem("backup"), "old");
});

test("preserves both slots if either slot conflicts with the interrupted write", () => {
  const storage = createMemoryStorage({ primary: "old", backup: "older" });
  const { staged, changes } = stageRunSlots(storage);
  staged.setItem("primary", "new");
  staged.setItem("backup", "old");
  storage.setItem("backup", "external save");

  assert.throws(() =>
    applyRunJournal(storage, [...changes.values()], ["primary", "backup"]),
  /changed before recovery/);
  assert.equal(storage.getItem("primary"), "old");
  assert.equal(storage.getItem("backup"), "external save");
});

test("finishes an interrupted run cleanup without recreating its deleted primary", () => {
  const storage = createMemoryStorage({ primary: "old", backup: "older" });
  const { staged, changes } = stageRunSlots(storage);
  staged.removeItem("primary");
  staged.removeItem("backup");
  storage.removeItem("primary");

  applyRunJournal(storage, [...changes.values()], ["primary", "backup"]);
  assert.equal(storage.getItem("primary"), null);
  assert.equal(storage.getItem("backup"), null);
});
