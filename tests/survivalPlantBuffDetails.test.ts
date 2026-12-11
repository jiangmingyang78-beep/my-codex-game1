import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createPlantRegistry,
  spawnPlant,
} from "../src/frontend/src/systems/survival/plantRegistry.ts";
import { tickPlants } from "../src/frontend/src/systems/survival/plantGrowth.ts";
import { survivalWorldDetails } from "../src/frontend/src/survival/survivalWorldDetails.js";

function fixture(autoWater = false) {
  const registry = createPlantRegistry();
  const plant = spawnPlant(registry, "frost_pine", 5, 17)!;
  Object.assign(plant, {
    wateredSec: 3.25,
    fertilizedSec: 4.5,
    fertilizeMult: 1.8,
  });
  const weatherMods = { name: "Weather", autoWater };
  const details = survivalWorldDetails(
    {
      survival: {},
      cultivatedAt: () => plant,
      weatherMods,
      survivalHeatSources: () => [],
      localPlantGrowth: () => 1,
    },
    null,
  );
  return {
    plant,
    rows: () =>
      Object.fromEntries(details.read({ cell: { x: 5, y: 17 } }).rows),
    tick: (dt: number) => tickPlants(registry, dt, weatherMods, [], 16),
  };
}

test("plant details reflect actual independent water and fertilizer expiry", () => {
  const { plant, rows, tick } = fixture();
  assert.equal(rows().Water, "×1.35 · 4 s left");
  assert.equal(rows().Fertilizer, "×1.8 · 5 s left");
  assert.equal(plant.wateredSec, 3.25);
  assert.equal(plant.fertilizedSec, 4.5);
  tick(3.25);
  assert.equal(rows().Water, "×1 · Dry");
  assert.equal(rows().Fertilizer, "×1.8 · 2 s left");
  tick(1.25);
  assert.equal(rows().Fertilizer, "×1");
});

test("automatic weather water has no fixed expiry; mature plants omit countdowns", () => {
  const { plant, rows } = fixture(true);
  assert.equal(rows().Water, "×1.35 · Watered by weather");
  assert.equal(rows().Fertilizer, "×1.8 · 5 s left");
  plant.stage = 2;
  assert.equal(rows()["Growth remaining"], "Mature");
  assert.doesNotMatch(rows().Water, /s left|weather/);
  assert.doesNotMatch(rows().Fertilizer, /s left/);
});

test("plant inspection keeps temporary frost protection separate from nearby heat", () => {
  const registry = createPlantRegistry();
  const plant = spawnPlant(registry, "frost_pine", 5, 17)!;
  plant.frostProofSec = 2.1;
  const weatherMods = {
    name: "Blizzard",
    weatherId: "blizzard",
    plantGrowthMult: 0.35,
  };
  let heat: { x: number; y: number; radius: number }[] = [];
  const details = survivalWorldDetails(
    {
      survival: {},
      cultivatedAt: () => plant,
      weatherMods,
      survivalHeatSources: () => heat,
      localPlantGrowth: () => 1,
    },
    null,
  );
  const warmth = () =>
    Object.fromEntries(details.read({ cell: { x: 5, y: 17 } }).rows).Warmth;
  assert.equal(warmth(), "×1.35 · Frost protection: 3 s left");
  heat = [{ x: 88, y: 280, radius: 16 }];
  assert.equal(
    warmth(),
    "×1.35 · Protected by nearby heat · Frost protection: 3 s left",
  );
  tickPlants(registry, 2.1, weatherMods, heat, 16);
  assert.equal(plant.frostProofSec, 0);
  assert.equal(warmth(), "×1.35 · Protected by nearby heat");
  heat = [];
  assert.equal(warmth(), "×1");
});
