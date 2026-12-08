import assert from "node:assert/strict";
import test from "node:test";
import { readMythState } from "@/systems/myth/mythState";
import {
  consecrateTree,
  hasSacredInfluence,
  trackedSacredTrees,
} from "@/systems/myth/sacredTrees";
import {
  createPlantRegistry,
  spawnPlant,
} from "@/systems/survival/plantRegistry";

test("the consecrated Shinboku ward covers exactly five tiles in any direction", () => {
  const survival = { myth: readMythState(), stock: { shimenawa: 2 } };
  const registry = createPlantRegistry();
  const pine = spawnPlant(registry, "frost_pine", 9, 15, { stage: 2 });
  assert.ok(pine);
  assert.equal(consecrateTree(survival, pine), true);
  assert.equal(consecrateTree(survival, pine), false);
  assert.equal(survival.stock.shimenawa, 1);
  const trees = trackedSacredTrees(registry, 0);
  const warded = (x: number, y: number) =>
    hasSacredInfluence(trees, x, y, "wardRadius", "shinboku_cedar");
  assert.equal(warded(14, 15), true);
  assert.equal(warded(15, 15), false);
  assert.equal(warded(12, 19), true);
  assert.equal(warded(13, 19), false);
});
