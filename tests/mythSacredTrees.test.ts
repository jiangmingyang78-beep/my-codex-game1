import assert from "node:assert/strict";
import test from "node:test";
import { ElementGrid } from "@/core/elementGrid";
import { makeSacredTreeTick } from "@/survival/mythTreeRuntime.js";
import { readMythState } from "@/systems/myth/mythState";
import { sacredBanyanSite, sacredTreeAt } from "@/systems/myth/sacredTreeSites";
import {
  consecrateTree,
  gatherSacredTree,
  hasSacredInfluence,
  recordSacredLogging,
  sacredDawnDrop,
  sacredTreeGrowth,
  trackedSacredTrees,
} from "@/systems/myth/sacredTrees";
import { createPlantRegistry, getPlantBySeed, spawnPlant } from "@/systems/survival/plantRegistry";
import { deserializePlants, isPristineWildPlant, serializePlants } from "@/systems/survival/plantSystem";

test("sacred flora is generation-gated and the seed selects a single banyan site", () => {
  const meadow = () => ({ tile: 1, reservation: 0 });
  assert.equal(sacredBanyanSite(52, 5, meadow), null);
  const site = sacredBanyanSite(52, 6, meadow)!;
  assert.deepEqual(sacredBanyanSite(52, 6, meadow), site);
  const distance = Math.hypot(site.x - 6, site.y - 16);
  assert.ok(distance >= 18 && distance <= 36);
  assert.equal(sacredTreeAt(52, 6, site.x, site.y, 1, 1, site), "ashvattha_banyan");
  assert.equal(sacredTreeAt(52, 5, site.x, site.y, 11, 1, null), undefined);
});

test("daytime Fusang melts ground in the existing element persistence layer", () => {
  const survival = { seed: 52, age: 5, myth: readMythState(), stock: {} };
  const plantRegistry = createPlantRegistry();
  spawnPlant(plantRegistry, "fusang_sapling", 5, 16, { stage: 2 });
  const elementGrid = new ElementGrid(16);
  const run = {
    survival, plantRegistry, elementGrid, DAY_SECONDS: 60,
    player: { x: 80, y: 256 },
    dailyClock: { day: 1, dawnEnd: 6, duskStart: 36, nightStart: 48 },
    elementTerrain: { snowy: (x: number, y: number) => x === 6 && y === 16 },
    sound: () => assert.fail("no cue at daylight"),
    dropGroundItems: () => assert.fail("no dawn drop"),
    presentElements: () => {},
  };
  makeSacredTreeTick(run)(1, 4, true);
  assert.equal(elementGrid.at(6, 16)?.meltedSnow, 1);
  const restored = ElementGrid.fromLayers(undefined, elementGrid.saveLayers(), 16, 52);
  assert.equal(restored.at(6, 16)?.meltedSnow, 1);
  const trees = trackedSacredTrees(plantRegistry, 5);
  assert.equal(sacredTreeGrowth(trees, survival.myth, 6, 16, 1, false, false), 1.25);
  assert.equal(sacredTreeGrowth(trees, survival.myth, 6, 16, 1, true, false), 1);
});

test("dawn dew and offerings persist, and converted trees remain in the plant registry", () => {
  const survival = { seed: 52, myth: readMythState(), stock: { shimenawa: 1, stone: 2 } };
  const registry = createPlantRegistry();
  const parijata = spawnPlant(registry, "parijata_tree", 2, 4, { stage: 2 })!;
  const banyan = spawnPlant(registry, "ashvattha_banyan", 6, 4, { stage: 2 })!;
  const cedar = spawnPlant(registry, "frost_pine", 11, 4, { stage: 2, wild: true })!;
  assert.equal(getPlantBySeed("shimenawa"), undefined);
  assert.equal(consecrateTree(survival, cedar), true);
  const loaded = deserializePlants(serializePlants(registry));
  assert.equal(loaded.get(cedar.key)?.plantId, "shinboku_cedar");
  assert.equal(isPristineWildPlant(loaded.get(cedar.key)!), false);
  const trees = trackedSacredTrees(loaded, 1);
  assert.equal(hasSacredInfluence(trees, 7, 4, "shelterRadius"), true);
  assert.equal(hasSacredInfluence(trees, 15, 4, "wardRadius", "shinboku_cedar"), true);
  assert.deepEqual(sacredDawnDrop(survival, parijata, 2), { soma_dew: 1 });
  assert.ok(gatherSacredTree(survival, banyan, 2));
  const reload = { ...survival, myth: readMythState(JSON.parse(JSON.stringify(survival.myth))) };
  assert.equal(sacredDawnDrop(reload, parijata, 2), null);
  assert.equal(gatherSacredTree(reload, banyan, 2), null);
  assert.equal(reload.stock.stone, 1);
});

test("protected woodland grows faster until overharvesting triggers the cedar penalty", () => {
  const survival = { seed: 52, myth: readMythState(), stock: { berry: 1 } };
  const registry = createPlantRegistry();
  const cedar = spawnPlant(registry, "kodama_cedar", 2, 4, { stage: 2 })!;
  const trees = trackedSacredTrees(registry, 1);
  assert.equal(sacredTreeGrowth(trees, survival.myth, 3, 4, 2, false, true), 1.5);
  for (let x = 2; x < 5; x++) recordSacredLogging(survival, trees, x, 5, 2);
  assert.equal(sacredTreeGrowth(trees, survival.myth, 3, 4, 3, false, true), 1);
  assert.deepEqual(gatherSacredTree(survival, cedar, 3), {});
  assert.equal(survival.stock.berry, 0);
  assert.equal(sacredTreeGrowth(trees, survival.myth, 3, 4, 3, false, true), 1.5);
});
