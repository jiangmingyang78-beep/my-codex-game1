import assert from "node:assert/strict";
import test from "node:test";
import { EVT, makeEvent } from "@/core/events";
import { applyRunEventsToMeta, emptyMeta } from "@/core/meta";
import { createRun } from "@/core/run";
import { exportRunSave, importRunSave, loadRun, saveRun } from "@/core/save";
import { contractArchive, difficultyModifiers, restoreDifficultyContracts } from "@/systems/combat/difficultyContracts";
import { createMemoryStorage, getTestSystems } from "./fixtures/testFactories";

const sys = getTestSystems();
const catalog = sys.data.difficultyContracts;

function equipped(ids: string[]) {
  return createRun({ systems: sys, seed: 12345, runId: "contract-run", difficultyContractIds: ids });
}

test("settlement applies the combined bonus once and portable saves preserve the selected contracts and reward base", () => {
  const run = equipped(["bitter_cold", "shadow_frenzy"]);
  const meta = emptyMeta();
  const kill = makeEvent(EVT.enemyDefeated, 0, 0, { enemyId: "snow_weasel" });
  const craft = makeEvent(EVT.craftDone, 0, 0, { recipeId: "cook_ration" });
  const smelt = makeEvent(EVT.craftDone, 0, 0, { recipeId: "smelt_iron" });
  const end = makeEvent(EVT.runEnded, 0, 0, { status: "dead" });
  applyRunEventsToMeta(meta, run, [kill, kill, kill, craft, smelt]);
  assert.equal(meta.progress.totalKills, 3);
  assert.equal(meta.progress.totalConsumablesCrafted, 1);

  const storage = createMemoryStorage();
  assert.ok(saveRun(storage, run, sys).ok);
  const portable = exportRunSave(storage, sys);
  assert.equal(typeof portable, "string");
  const imported = createMemoryStorage();
  assert.ok(importRunSave(imported, portable as string, sys).ok);
  const saved = loadRun(imported, sys).snapshot;
  assert.ok(saved);
  const resumed = createRun(
    { systems: sys, difficultyContractIds: ["lone_flame"] },
    saved,
  );
  assert.deepEqual(contractArchive(resumed), {
    ids: ["bitter_cold", "shadow_frenzy"],
    kills: 3,
    consumables: 1,
  });
  assert.equal(difficultyModifiers(resumed).rewardMultiplier, 1.5);
  applyRunEventsToMeta(meta, resumed, [kill, craft, end]);
  assert.equal(meta.progress.totalKills, 6);
  assert.equal(meta.progress.totalConsumablesCrafted, 3);
  assert.equal(
    applyRunEventsToMeta(meta, resumed, [kill, craft, end]).changed,
    false,
  );
  assert.equal(meta.progress.totalKills, 6);
  assert.equal(meta.progress.totalConsumablesCrafted, 3);

  const old = createMemoryStorage();
  assert.ok(saveRun(old, equipped([]), sys).ok);
  const encoded = old.getItem(sys.data.balance.storage.runKey);
  assert.ok(encoded);
  assert.equal(
    Object.hasOwn(JSON.parse(encoded), "difficultyContracts"),
    false,
  );
  const standard = loadRun(old, sys).snapshot;
  assert.ok(standard);
  assert.equal(difficultyModifiers(standard).rewardMultiplier, 1);
});

test("unknown contract IDs and invalid counts in save metadata do not affect the run", () => {
  const run = equipped([]);
  restoreDifficultyContracts(run, catalog, {
    ids: ["brittle_torch", "brittle_torch", 7, "missing"],
    kills: -2,
    consumables: 1.5,
  });
  assert.deepEqual(contractArchive(run), {
    ids: ["brittle_torch"],
    kills: 0,
    consumables: 0,
  });
});
