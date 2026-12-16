import assert from "node:assert/strict";
import { test } from "node:test";
import { createRendererCursor } from "@/survival/rendererCursor.js";
import { survivalCellKey } from "@/systems/survival/survivalBiomes.ts";

test("tile cursor keeps wildlife precedence without creating find callbacks", () => {
  const cell = { x: 5, y: 16 };
  const id = survivalCellKey(cell.x, cell.y);
  const wildlife = [
    { id: "elsewhere", kind: "fox" },
    { id, kind: "hare" },
    { id, kind: "fox" },
  ];
  let findCalls = 0;
  wildlife.find = (predicate) => {
    findCalls++;
    return Array.prototype.find.call(wildlife, predicate);
  };
  let hole = false;
  let crop = null;
  let wildPlant = "berry";
  let wildlifeReads = 0;
  const captions = [];
  const deps = {
    ctx: {
      strokeRect() {},
      fillText(caption) {
        captions.push(caption);
      },
    },
    wildPlants: { berry: { name: "Frostberries" } },
    oreTypes: { stone: { name: "Stone" } },
    wildSpeciesById: new Map([
      ["hare", { name: "Grass Hare" }],
      ["fox", { name: "Snow Fox" }],
    ]),
    getState: () => ({ phase: "play", camera: { x: 0, y: 0 } }),
    containsTile: () => true,
    terrainTile: () => "soil",
    getTerrainHelpers: () => ({}),
    iceFishingSpotAt: () => hole,
    wildPlantAt: () => wildPlant,
    veinAt: () => "stone",
    cultivatedAt: () => crop,
    harvestable: () => false,
    canReachCell: () => true,
    hoverCell: () => cell,
    heldTool: () => "hand",
    getChosenPlan: () => null,
    getCraftJob: () => null,
    getWildlife: () => {
      wildlifeReads++;
      return wildlife;
    },
    getPointerPress: () => null,
  };
  const { drawTileCursor } = createRendererCursor(deps, {}, { rect() {} });
  for (let i = 0; i < 24; i++) drawTileCursor();
  assert.deepEqual(captions.splice(0), Array(24).fill("Grass Hare"));
  assert.equal(wildlifeReads, 24);

  hole = true;
  drawTileCursor();
  hole = false;
  crop = { plantId: "fusang_sapling", stage: 1 };
  drawTileCursor();
  assert.equal(wildlifeReads, 24);
  crop = null;
  wildlife.splice(1);
  drawTileCursor();
  wildPlant = null;
  drawTileCursor();
  assert.deepEqual(captions, [
    "Ice Fishing",
    "Young Fusang",
    "Frostberries",
    "Stone",
  ]);
  assert.equal(findCalls, 0);
});
