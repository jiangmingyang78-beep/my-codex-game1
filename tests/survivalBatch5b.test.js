import assert from "node:assert/strict";
import test from "node:test";
import { COAL_VEIN } from "@/systems/survival/survivalBiomes.ts";
import { DROP_TIME, SIZE } from "@/survival/config.js";

const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
const canvas = () => ({
  toDataURL: () => "data:image/png;base64,",
  getContext: () => ({
    translate() {},
    scale() {},
    fillRect() {},
    putImageData() {},
    drawImage() {},
    getImageData: (_x, _y, width, height) => ({
      data: new Uint8ClampedArray(width * height * 4),
    }),
  }),
});
Object.defineProperty(globalThis, "document", {
  configurable: true,
  value: { createElement: canvas },
});
let mod;
try {
  mod = await import("@/survival/ecologyAndWildlife.js");
} finally {
  if (previous) Object.defineProperty(globalThis, "document", previous);
  else Reflect.deleteProperty(globalThis, "document");
}

test("5B ecology facade preserves export and API; feeding and loot pickup keep ordering", (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: canvas },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  });
  const state = {
    tick: 0,
    player: { x: 0, y: 0 },
    plantRegistry: new Map(),
    survival: {
      age: 12,
      stock: { berry: 1, fur: 0 },
      wildFeed: {},
      groundItems: {},
    },
  };
  const calls = [];
  const ui = new Map();
  const ecology = mod.createEcologyAndWildlife({
    $: (id) => {
      if (!ui.has(id)) ui.set(id, {});
      return ui.get(id);
    },
    terrainContent: {
      0: { id: "tree" },
      6: { id: "rock" },
      [COAL_VEIN]: { id: "coal" },
    },
    stockLabels: { berry: "Berry", fur: "Fur" },
    defineContentGroup: (_group, defs) =>
      Object.fromEntries(
        Object.entries(defs).map(([key, def]) => [
          key,
          {
            ...def,
            contentId: key,
            name: key,
          },
        ]),
      ),
    getState: () => state,
    heldQuickItem: () => null,
    clearVisibleCells: () => calls.push("invalidate"),
    worldCell: () => ({ x: 0, y: 0 }),
    say: (message, tone) => calls.push([message, tone]),
    sparks: () => calls.push("sparks"),
    sound: (name) => calls.push(name),
  });
  assert.deepEqual(Object.keys(mod), ["createEcologyAndWildlife"]);
  assert.deepEqual(Object.keys(ecology), [
    "wildPlants",
    "wildSpecies",
    "oreTypes",
    "rockArt",
    "plantArt",
    "cultivatedPlantArt",
    "cultivatedPlantStages",
    "wildAnimalArt",
    "wildSpeciesById",
    "terrainResources",
    "cultivatedAt",
    "canMatureSurvivalPlant",
    "seedPlantChunk",
    "seedNearbyPlants",
    "ecologyBiome",
    "habitatSummary",
    "wildPlantAt",
    "veinAt",
    "rockMaterial",
    "wildlifeGround",
    "updateWildlife",
    "tendWildAnimal",
    "harvestResource",
    "harvestable",
    "dropGroundItems",
    "paintPickupBar",
    "updatePickupBar",
    "collectGroundItems",
    "getWildlife",
    "setWildlife",
    "clearWildlifeSector",
    "resetEcologyState",
    "getDropMotion",
    "clearPickupNotices",
  ]);
  const animal = { id: "nest", kind: "hare", x: 0, y: 0 };
  const animals = [animal];
  ecology.setWildlife(animals);
  assert.equal(ecology.getWildlife(), animals);
  assert.equal(ecology.tendWildAnimal(animal), true);
  assert.equal(state.survival.stock.berry, 0);
  assert.equal(state.survival.wildFeed.nest, 33);
  assert.equal(ecology.tendWildAnimal(animal), false);
  state.survival.age = 33;
  assert.equal(ecology.tendWildAnimal(animal), true);
  const [pile] = Object.values(state.survival.groundItems);
  assert.equal(pile.landsAt, 33 + DROP_TIME);
  assert.deepEqual(ecology.getDropMotion().get(pile), { x: 0, y: -8, age: 33 });
  assert.equal(ecology.collectGroundItems(), false);
  state.survival.age += DROP_TIME;
  state.player.x = SIZE / 2;
  state.player.y = SIZE / 2;
  assert.equal(ecology.collectGroundItems(), true);
  assert.equal(state.survival.stock.fur, 1);
  assert.deepEqual(calls.slice(-3), ["invalidate", "sparks", "cue"]);
  ecology.resetEcologyState();
  assert.deepEqual(ecology.getWildlife(), []);
});
