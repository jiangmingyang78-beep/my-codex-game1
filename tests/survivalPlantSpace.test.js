import assert from "node:assert/strict";
import test from "node:test";
import { createEcologyPlantSeeding } from "@/survival/ecologyPlantSeeding.js";
import { survivalWorldDetails } from "@/survival/survivalWorldDetails.js";
import { plantSpaceClear } from "@/survival/survivalPlantSpace.js";

test("Plant inspection only reads occupancy; planting still invalidates when allowed", () => {
  const plant = {
    plantId: "frost_pine", tx: 5, ty: 17, stage: 1, growthSec: 0,
    fertilizeMult: 1, wateredSec: 0, fertilizedSec: 0, frostProofSec: 0,
  };
  const occupied = { x: 88, y: 280 };
  const player = { x: 88, y: 264 };
  const animal = { x: 50, y: 280 };
  const corpse = { ...occupied, hp: 0 };
  const cellOverlaps = (entity, at) =>
    Math.abs(entity.x - at.x) < 12 && Math.abs(entity.y - at.y) < 12;
  const state = { player, survival: { animals: [animal] }, enemies: [corpse], cellOverlaps };
  let revisions = 0;
  const ecology = createEcologyPlantSeeding(
    { getState: () => state, incrementObstacleVersion: () => { revisions++; } },
    {},
    cellOverlaps,
  );
  const panel = survivalWorldDetails({
    ...state,
    canMatureSurvivalPlant: ecology.canMatureSurvivalPlant,
    cultivatedAt: () => plant,
    weatherMods: { name: "Clear", weatherId: "clear" },
    survivalHeatSources: () => [],
    localPlantGrowth: () => 1,
  });
  const estimate = () => panel.read({ cell: { x: 5, y: 17 } }).rows[0][1];
  for (let i = 0; i < 24; i++)
    assert.match(estimate(), /^~\d+ s at current rate$/);
  assert.equal(revisions, 0);

  for (let i = 0; i < 24; i++) assert.equal(plantSpaceClear(state, plant), true);
  assert.equal(revisions, 0);

  for (const blocker of [player, animal, corpse]) {
    const starting = { ...blocker };
    Object.assign(blocker, occupied, { hp: 1 });
    assert.equal(estimate(), "Paused · needs clear space");
    assert.equal(plantSpaceClear(state, plant), false);
    assert.equal(ecology.canMatureSurvivalPlant(plant), false);
    assert.equal(revisions, 0);
    Object.assign(blocker, starting);
  }
  assert.equal(plantSpaceClear(state, plant), true);
  assert.equal(ecology.canMatureSurvivalPlant(plant), true);
  assert.equal(revisions, 1);
});
