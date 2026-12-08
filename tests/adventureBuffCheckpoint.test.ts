import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import { step } from "@/core/run";
import {
  encodeRun,
  parseEnvelope,
  parseSnapshot,
} from "@/core/runSaveEnvelope";
import { loadRun, saveRun } from "@/core/save";
import { consumeItem } from "@/systems/inventory";
import {
  createMemoryStorage,
  createTestRun,
  getTestSystems,
} from "./fixtures/testFactories";

const sys = getTestSystems();

for (const duration of [0.0205, 90]) {
  test(`Adventure keeps the latest checkpoint as a ${duration}s buff expires`, () => {
    const { x, y } = sys.world.campfire;
    const run = createTestRun({
      hero: { x, y, hunger: 80 },
      inventory: { warm_stew: 1 },
    });
    const storage = createMemoryStorage();
    const auto = sys.data.balance.storage.autosaveIntervalSec;
    const dt = duration === 90 ? 0.05 : 0.02;
    assert.equal(saveRun(storage, run, sys).ok, true);
    assert.equal(consumeItem(run, sys, "warm_stew").ok, true);
    const buff = run.buffs.warm_stew;
    assert.equal(buff.remainingSec, 90);
    if (duration !== 90) {
      buff.remainingSec = duration;
      run.autosaveSec = auto - dt;
    }
    let events = [];
    for (let i = 0; i < Math.floor(duration / dt); i++)
      events = step(run, { sec: dt }, sys);
    const remaining = buff.remainingSec;
    assert.ok(remaining > 0 && remaining < 0.001, String(remaining));
    assert.ok(events.some(({ type }) => type === EVT.saveDue));
    assert.equal(saveRun(storage, run, sys).ok, true);
    const raw = storage.getItem(sys.data.balance.storage.runKey);
    assert.ok(raw);
    const envelope = parseEnvelope(raw);
    assert.ok(envelope.ok);
    const parsed = parseSnapshot(envelope, sys);
    const loaded = loadRun(storage, sys);
    assert.equal(
      loaded.status,
      "ok",
      JSON.stringify({
        reason: parsed.ok ? null : parsed.reason,
        loadedElapsed: loaded.snapshot?.elapsedSec,
        expectedElapsed: run.elapsedSec,
      }),
    );
    assert.ok(loaded.snapshot);
    assert.equal(loaded.snapshot.elapsedSec, run.elapsedSec);
    assert.equal(loaded.snapshot.buffs.warm_stew.remainingSec, remaining);
    step(loaded.snapshot, { sec: dt }, sys);
    assert.equal(loaded.snapshot.buffs.warm_stew, undefined);
  });
}

test("Adventure still rejects invalid buff times and effect multipliers", () => {
  for (const [remainingSec, multiplier] of [
    [0, 0.75],
    [-0.0005, 0.75],
    [3600.01, 0.75],
    [Number.POSITIVE_INFINITY, 0.75],
    [10, 0],
    [10, 1.5],
  ]) {
    const run = createTestRun({
      buffs: {
        warm_stew: {
          effect: "night_light_drain_multiplier",
          multiplier,
          remainingSec,
        },
      },
    });
    const envelope = parseEnvelope(encodeRun(run, 1));
    assert.ok(envelope.ok);
    assert.deepEqual(parseSnapshot(envelope, sys), {
      ok: false,
      reason: "invalid_buff",
    });
  }
});
