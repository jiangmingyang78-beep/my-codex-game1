import assert from "node:assert/strict";
import { createMemoryStorage } from "@/core/storage";
import { point } from "@/survival/config.js";
import { createSurvivalWorldInitializer } from "@/survival/newSurvivalWorld.js";
import { createSurvivalSave } from "@/survival/save.js";
import { spawnPlant, tileKey } from "@/systems/survival/plantSystem";

const oldDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
Object.defineProperty(globalThis, "document", {
  configurable: true,
  value: {
    createElement: () => ({
      toDataURL: () => "data:image/png;base64,",
      getContext: () => ({
        fillRect() {},
        putImageData() {},
        getImageData: (_x, _y, w, h) => ({
          data: new Uint8ClampedArray(w * h * 4),
        }),
      }),
    }),
  },
});
let farmModule;
try {
  farmModule = await import("@/survival/farmingAndActions.js");
} finally {
  if (oldDocument) Object.defineProperty(globalThis, "document", oldDocument);
  else Reflect.deleteProperty(globalThis, "document");
}

export { farmModule };

const noop = () => {};
const defaults = {
  defaultQuickbar: [null],
  initialStock: {},
  tuning: { resourceDensity: 1, startingSupplyMultiplier: 1 },
  henId: "hen",
  sheepId: "sheep",
};
const makeWorld = createSurvivalWorldInitializer(defaults);
export const cell = { x: 3, y: 3 };

export function farm(seed) {
  const run = {
    survival: makeWorld(seed),
    plantRegistry: new Map(),
    player: { ...point(cell.x, cell.y), dx: 1, dy: 0, hp: 5 },
    dailyClock: { day: 1 },
    tick: 0,
  };
  const drops = [];
  const actions = farmModule.createFarmingAndActions({
    getState: () => run,
    cultivatedAt: (x, y) => run.plantRegistry.get(tileKey(x, y)),
    containsTile: () => true,
    terrainTile: () => 0,
    getCraftJob: noop,
    heldQuickItem: noop,
    examineSite: noop,
    getSurvivalCamp: () => ({ x: 10, y: 10 }),
    nightGuests: () => [],
    isSurvivalNearWater: () => false,
    wildPlantAt: () => "berry",
    rates: { wildRegrowthSec: 30 },
    wildPlants: { berry: { color: "#abcdef" } },
    stockLabels: { berry: "Berry" },
    removedResources: new Set(),
    incrementObstacleVersion: noop,
    survivalStockKey: (key) => key,
    dropGroundItems: (_, pile) => drops.push(pile),
    survivalViews: {
      queueHarvest: (_, key, count) => drops.push({ [key]: count }),
    },
    costLabel: () => "",
    sparks: noop,
    actionAt: noop,
    setMessage: noop,
    sound: noop,
    survivalHud: noop,
    writeSave: noop,
  });
  function plant(id, x = cell.x, stage = 2) {
    const p = spawnPlant(run.plantRegistry, id, x, cell.y, { stage });
    assert.ok(p);
    return p;
  }
  return { run, plant, drops, act: (tool) => actions.actSurvival(cell, tool) };
}

export function saveApi(run) {
  const storage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: createMemoryStorage(),
  });
  try {
    return createSurvivalSave({
      ...defaults,
      mode: "survival",
      contentById: new Map(
        ["gate", "coop", "fence"].map((key) => [key, { group: "build", key }]),
      ),
      contentId: (_, key) => key,
      stockLabels: {},
      getState: () => ({
        ...run,
        enemies: [],
        fishing: { rngState: 17 },
        weatherState: { rngState: 25 },
        elementGrid: { saveLayers: () => ({}) },
        survivalViews: { stockForSave: (stock) => stock },
        critterWork: {},
      }),
    });
  } finally {
    if (storage) Object.defineProperty(globalThis, "localStorage", storage);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
}
