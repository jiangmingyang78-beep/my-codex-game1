import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import type { GameData } from "@/core/dataTypes";
import type { WorldLayout } from "@/systems/world/worldLayout";
import { placeWorldResources } from "@/systems/world/worldPlacement";
import { TILE } from "@/systems/world/worldTypes";

function fixture() {
  const data = {
    tileSize: 10,
    worldObjects: { renewableWoodNodeIds: ["wood"] },
    balance: { starting: { regionId: "test" } },
    items: new Map([["ore", {}]]),
    regions: new Map(),
    dawnRenewal: { renewableItemIds: [] },
  } as unknown as GameData;
  const layout: WorldLayout = {
    seed: 7,
    heroStart: { x: 1, y: 1 },
    campfire: { x: 0, y: 0 },
    spawns: {},
    renewableWoodTiles: { wood: { x: 4, y: 4 } },
    regions: [
      {
        bounds: { id: "test", x0: 0, y0: 0, x1: 19, y1: 19 },
        terrain: [],
        nodes: [{ itemId: "ore", idPrefix: "ore", count: 4, yield: 2 }],
        trees: { density: 0.4, maxX: 16 },
      },
    ],
  };
  const grid = { w: 20, h: 20, tiles: new Uint8Array(400).fill(TILE.snow) };
  grid.tiles[8 * grid.w + 8] = TILE.path;
  return { data, layout, grid };
}

test("node retries and tree scattering reproduce the pre-split seed 7 grid", () => {
  const { data, layout, grid } = fixture();
  const nodes = placeWorldResources(data, grid, layout);
  assert.deepEqual(
    nodes.map(({ id, x, y }) => [id, x, y]),
    [
      ["wood", 45, 45],
      ["ore_1", 135, 115],
      ["ore_2", 95, 85],
      ["ore_3", 95, 115],
      ["ore_4", 75, 65],
    ],
  );
  // Captured from the original worldGen placement code at d0485ac.
  assert.equal(
    createHash("sha256").update(grid.tiles).digest("hex"),
    "105cd432aa8c87d16e37c2e47afbbdf3978302dc9c1da505ffa4a9c1d4d16358",
  );
});

test("fully dense edges respect clipped camp reservations, paths and renewable wood", () => {
  const { data, layout, grid } = fixture();
  layout.regions[0].trees = { density: 1, maxX: 16 };
  layout.regions[0].nodes = [];
  placeWorldResources(data, grid, layout);
  const tile = (x: number, y: number) => grid.tiles[y * grid.w + x];
  assert.equal(tile(2, 2), TILE.snow);
  assert.equal(tile(5, 5), TILE.snow);
  assert.equal(tile(6, 5), TILE.tree);
  assert.equal(tile(8, 8), TILE.path);
  assert.equal(tile(16, 2), TILE.tree);
  assert.equal(tile(17, 2), TILE.snow);
});
