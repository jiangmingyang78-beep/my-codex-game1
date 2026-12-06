import assert from "node:assert/strict";
import { test } from "node:test";
import { createFarmCultivatedTools } from "@/survival/farmCultivatedTools.js";
import {
  createPlantRegistry,
  getPlantBySeed,
  spawnPlant,
  tileKey,
} from "@/systems/survival/plantSystem";

test("Planting denial names the held seed's existing terrain rules or an occupied tile", () => {
  const plants = createPlantRegistry();
  const feedback: { message: string; kind: string }[] = [];
  let terrain = "farmland";
  let item = "pine_cone";
  let reserved = false;
  const stock = { pine_cone: 2, ember_acorn: 2 };
  const state = { nextWork: 0 };
  const stockLabels = { pine_cone: "Frostpine Cone", ember_acorn: "Ember Acorn" };
  const tools = createFarmCultivatedTools(
    {
      stockLabels,
      heldQuickItem: () => ({ key: item }),
      isSurvivalNearWater: () => false,
      getSurvivalTerrainTag: () => terrain,
      getWildlife: () => [],
      sparks() {},
      actionAt() {},
    },
    state,
    {
      featureAt: () => reserved,
      say(message: string, kind: string) { feedback.push({ message, kind }); },
    },
    {},
  );
  const cell = { x: 3, y: 4 };
  const plant = () => tools.actPlant(cell, 1, plants, 3, 4, 203, { x: 56, y: 72 }, stock, null, null);
  assert.equal(plant(), undefined);
  assert.deepEqual(feedback.at(-1), {
    message: "Plant Frostpine Cone on snow, grass, or soil.",
    kind: "denied",
  });
  item = "ember_acorn";
  assert.equal(plant(), undefined);
  const terrainList = new Intl.ListFormat("en-US", { type: "disjunction" });
  assert.equal(
    feedback.at(-1)?.message,
    `Plant Ember Acorn on ${terrainList.format(getPlantBySeed(item)!.allowedTerrain)}.`,
  );
  reserved = true;
  assert.equal(plant(), undefined);
  assert.equal(feedback.at(-1)?.message, "Choose an empty tile for planting.");
  reserved = false;
  const existing = spawnPlant(plants, "snow_berry_bush", 3, 4);
  assert.ok(existing);
  assert.equal(plant(), undefined);
  assert.deepEqual(feedback.at(-1), {
    message: "A plant already grows here. Choose an empty tile.",
    kind: "denied",
  });
  assert.deepEqual(stock, { pine_cone: 2, ember_acorn: 2 });
  assert.equal(state.nextWork, 0);
  assert.equal(plants.get(tileKey(3, 4)), existing);
  existing.stump = true;
  assert.equal(plant(), undefined);
  assert.equal(feedback.at(-1)?.message, "Clear this stump before planting here.");
  assert.equal(stock.ember_acorn, 2);
  plants.clear();
  terrain = "soil";
  assert.equal(plant(), true);
  assert.equal(stock.ember_acorn, 1);
  assert.equal(plants.get(tileKey(3, 4))?.plantId, "charred_ancient");
});
