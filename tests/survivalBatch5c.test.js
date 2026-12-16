import assert from "node:assert/strict";
import test from "node:test";
import { SIZE } from "@/survival/config.js";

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

test("5C farming exposes the same keys; tilling and sowing retain effects and save order", () => {
  const effects = [];
  let terrain = 1;
  const cell = { x: 2, y: 2 };
  const state = {
    player: { x: 2.5 * SIZE, y: 2.5 * SIZE, dx: 1, dy: 0 },
    keys: new Set(["w"]),
    tick: 10,
    plantRegistry: new Map(),
    survival: { stock: { seed: 1 }, plots: {}, builds: {} },
  };
  assert.deepEqual(Object.keys(farmModule), ["createFarmingAndActions"]);
  const farm = farmModule.createFarmingAndActions({
    plotId: "plot",
    wheatCropId: "wheat",
    getState: () => state,
    getCraftJob: () => null,
    examineSite: () => false,
    containsTile: () => true,
    terrainTile: () => terrain,
    biomeAt: () => null,
    getSurvivalCamp: () => ({ x: 0, y: 0 }),
    getWell: () => ({ x: 9, y: 9 }),
    iceFishingSpotAt: () => null,
    nightGuests: () => [],
    getWildlife: () => [],
    cultivatedAt: () => null,
    wildPlantAt: () => null,
    actionAt: (label) => effects.push(label),
    sparks: () => effects.push("spark"),
    invalidateMiniLayer: () => effects.push("map"),
    clearVisibleCells: () => effects.push("visible"),
    setMessage: (line) => effects.push(line),
    sound: (cue) => effects.push(cue),
    survivalHud: () => effects.push("hud"),
    writeSave: () => effects.push("save"),
    clearAttackBuffer: () => effects.push("attack reset"),
  });
  assert.deepEqual(Object.keys(farm), [
    "canReachCell",
    "canvasWorldPoint",
    "worldCell",
    "canvasTile",
    "hoverCell",
    "facingCell",
    "interactCell",
    "clearPointer",
    "clearGameplayInput",
    "sameTile",
    "say",
    "onGrass",
    "farmable",
    "buildingBlocks",
    "featureAt",
    "cellOverlaps",
    "checkBuildPlacement",
    "tapTerrain",
    "secondaryTerrainAction",
    "tappedTerrainAction",
    "pointedEnemy",
    "attackToward",
    "tillable",
    "ripeCrop",
    "heldTerrainAction",
    "holdTerrain",
    "holdPointer",
    "actSurvival",
    "dropCultivatedItems",
    "harvestCrops",
    "harvestPlant",
    "interactWithHand",
    "careFor",
    "consumeProvision",
    "eat",
    "progressAnimal",
    "fenceNeighbors",
    "cancelPointerAction",
    "getPointerPress",
    "setPointerPress",
    "setMousePosition",
    "setPointerSelection",
    "consumePointerTool",
    "clearPointerCell",
    "resetNextWork",
    "clearNaturalHits",
    "getNaturalHits",
  ]);
  terrain = 3;
  assert.equal(farm.tillable(cell), false);
  farm.actSurvival(cell, "hoe");
  assert.deepEqual(effects.splice(0), [
    "This ground cannot be tilled. Look for fertile grass.",
    "denied",
  ]);
  terrain = 1;
  state.survival.builds[102] = "wall";
  assert.equal(farm.tillable(cell), false);
  farm.actSurvival(cell, "hoe");
  assert.deepEqual(effects.splice(0), [
    "This tile is occupied. Look for an empty patch of fertile grass.",
    "denied",
  ]);
  Reflect.deleteProperty(state.survival.builds, "102");
  assert.deepEqual(state.survival.plots, {});
  assert.equal(farm.tillable(cell), true);
  farm.actSurvival(cell, "hoe");
  const [plot] = Object.values(state.survival.plots);
  assert.deepEqual(plot, {
    contentId: "plot",
    crop: null,
    growth: 0,
    water: 0,
  });
  assert.deepEqual(effects.slice(0, 4), ["dig", "spark", "map", "visible"]);
  assert.deepEqual(effects.slice(-3), ["grass", "hud", "save"]);
  effects.length = 0;
  assert.equal(farm.tillable(cell), false);
  farm.actSurvival(cell, "hoe");
  assert.deepEqual(effects.splice(0), [
    "Plot already tilled. Tap it or press E with Hand to tend it.",
    "denied",
  ]);
  farm.tapTerrain(cell, "hand");
  assert.equal(plot.crop, "wheat");
  assert.equal(state.survival.stock.seed, 0);
  assert.deepEqual(effects, [
    "reach",
    "spark",
    "Wheat planted. Use the Watering Can if the soil is dry.",
    "grass",
    "hud",
    "save",
  ]);
  effects.length = 0;
  farm.actSurvival(cell, "seed");
  assert.deepEqual(effects, [
    "No Seeds. Craft Seeds from Wheat in your pack, or harvest ripe wheat.",
    "denied",
  ]);
  farm.setPointerSelection(cell, "hoe");
  assert.equal(farm.consumePointerTool(), "hoe");
  assert.equal(farm.consumePointerTool(), null);
  farm.setPointerPress({ id: 3 });
  farm.clearGameplayInput();
  assert.equal(farm.getPointerPress(), null);
  assert.equal(state.keys.size, 0);
});
