import assert from "node:assert/strict";
import test from "node:test";
import { readMythState } from "@/systems/myth/mythState";
import { gatherSacredTree, offerAtBanyan } from "@/systems/myth/sacredTrees";
import {
  createPlantRegistry,
  spawnPlant,
} from "@/systems/survival/plantRegistry";

test("the wish receipt names the actual winner of the offering tie without spending twice", () => {
  const tree = spawnPlant(createPlantRegistry(), "ashvattha_banyan", 9, 15, {
    stage: 2,
  });
  assert.ok(tree);
  const world = {
    seed: 52,
    myth: readMythState(),
    stock: { wood: 2, stone: 2, wheat: 2 },
  };
  assert.deepEqual(offerAtBanyan(world, tree, 1), {
    offering: "wood",
    drops: { seed: 1 },
  });
  assert.deepEqual(world.stock, { wood: 1, stone: 2, wheat: 2 });
  assert.equal(gatherSacredTree(world, tree, 1), null);
  assert.deepEqual(world.stock, { wood: 1, stone: 2, wheat: 2 });
  assert.deepEqual(gatherSacredTree(world, tree, 2), { rudraksha_bead: 1 });
  assert.deepEqual(world.stock, { wood: 1, stone: 1, wheat: 2 });
});
