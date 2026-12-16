import assert from "node:assert/strict";
import { test } from "node:test";
import { createRendererCursor } from "@/survival/rendererCursor.js";

test("tile cursor short-circuits lower-priority lookups and renders the selected label", () => {
  const calls: string[] = [];
  const labels: string[] = [];
  const record = <T>(label: string, value: T) => {
    calls.push(label);
    return value;
  };
  let kind = "fish";
  const cell = { x: 4, y: 16 };
  const cursor = createRendererCursor({
    ctx: { strokeRect() {}, fillText: (name: string) => labels.push(name) },
    getState: () => ({ phase: "play", camera: { x: 0, y: 0 } }),
    containsTile: () => true,
    terrainTile: () => 1,
    getTerrainHelpers: () => ({}),
    getChosenPlan: () => null,
    getCraftJob: () => false,
    getPointerPress: () => null,
    heldTool: () => "hand",
    harvestable: () => false,
    hoverCell: () => cell,
    canReachCell: () => true,
    iceFishingSpotAt: () => record("ice", kind === "fish"),
    cultivatedAt: () => record("cultivated", kind === "sapling" && {
      plantId: "fusang_sapling", stage: 0,
    }),
    getWildlife: () => record("wildlife", kind === "hare" ? [{ id: 804, kind: "hare" }] : []),
    wildSpeciesById: new Map([["hare", { name: "Snow Hare" }]]),
    wildPlantAt: () => record("plant", kind === "berry" && "berry"),
    wildPlants: { berry: { name: "Berry Bush" } },
    veinAt: () => record("ore", kind === "ore" ? "iron" : null),
    oreTypes: { iron: { name: "Iron Vein" } },
  }, {}, { rect() {} });
  for (let i = 0; i < 24; i++) cursor.drawTileCursor();
  assert.deepEqual(calls, Array(24).fill("ice"));
  assert.deepEqual(labels, Array(24).fill("Ice Fishing"));

  for (const [branch, expected, lookups] of [
    ["sapling", "Young Fusang", ["ice", "cultivated"]],
    ["hare", "Snow Hare", ["ice", "cultivated", "wildlife"]],
    ["berry", "Berry Bush", ["ice", "cultivated", "wildlife", "plant"]],
    ["ore", "Iron Vein", ["ice", "cultivated", "wildlife", "plant", "ore"]],
    ["empty", undefined, ["ice", "cultivated", "wildlife", "plant", "ore"]],
  ] as const) {
    kind = branch;
    calls.length = 0;
    labels.length = 0;
    cursor.drawTileCursor();
    assert.deepEqual(calls, lookups);
    assert.deepEqual(labels, expected ? [expected] : []);
  }
});
