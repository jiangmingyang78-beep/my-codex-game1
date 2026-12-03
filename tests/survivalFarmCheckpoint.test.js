import assert from "node:assert/strict";
import { test } from "node:test";
import { createSurvivalEntryFarmTick } from "@/survival/survivalEntryFarmTick.js";
import { harvestCropChain, ripeCrop } from "@/systems/survival/plantSystem";
import { seededValue } from "@/systems/survival/survivalNoise";

test("a campfire story and a pickup share the same checkpoint", () => {
  let seed = 0;
  while (seededValue(seed, 0, 5, 81) >= 0.45) seed++;
  for (const pickup of [false, true]) {
    const writes = [];
    const toasts = [];
    const run = {
      survival: {
        seed,
        age: 25,
        myth: { version: 1 },
        facilityStates: {},
        builds: {},
        plots: {},
        animals: [],
        stock: { water: 0, wood: 0 },
        campfireStory: { idleSec: 5, rolls: 0, readyAt: 0 },
        raid: { stage: "waiting" },
      },
      player: { x: 0, y: 0, hp: 5, hurt: 0 },
      dailyClock: { day: 1 },
      recipes: {},
      enemies: [],
      enemyProjectiles: [],
      enemyAoeZones: [],
      heldTool: () => "hand",
      getCraftJob: () => null,
      updatePeacefulVisitors: () => {},
      updateIceFishing: () => {},
      collectGroundItems: () => {
        if (pickup) run.survival.stock.wood++;
        return pickup;
      },
      campfireToast: { show: (text) => toasts.push(text) },
      saveTime: 3,
      writeSave: () =>
        writes.push([run.survival.campfireStory.lastId, run.survival.stock.wood]),
      survivalHud: () => {},
    };
    createSurvivalEntryFarmTick(run).updateSurvivalFarms(0.1, true, {
      x: 0,
      y: 0,
      radius: 32,
    });
    assert.equal(toasts.length, 1);
    assert.ok(run.survival.campfireStory.lastId);
    assert.deepEqual(writes, [[run.survival.campfireStory.lastId, Number(pickup)]]);
    assert.equal(run.saveTime, pickup ? 0 : 3.1);
  }
});

test("wheat becomes ready to harvest at the same growth value as the farm hint", () => {
  const registry = new Map();
  for (const [crop, growth, ripe] of [
    [null, 24, false],
    ["wheat", 23.99, false],
    ["wheat", 24, true],
  ]) {
    const plot = { crop, growth, water: 0 };
    assert.equal(ripeCrop(plot), ripe);
    const drops = harvestCropChain(registry, 0, 0, (x, y) =>
      x === 0 && y === 0 ? plot : undefined,
    );
    assert.equal(drops.length, Number(ripe));
  }
});
