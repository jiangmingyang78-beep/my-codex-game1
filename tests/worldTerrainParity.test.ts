import assert from "node:assert/strict";
import { test } from "node:test";
import { loadGameData } from "@/core/gameData";
import { WORLD_LAYOUT } from "@/systems/world/worldLayout";
import { carveTerrain } from "@/systems/world/worldOverrides";
import { TILE } from "@/systems/world/worldTypes";

test("row fills match one-tile writes across the full adventure layout", () => {
  const { widthTiles: w, heightTiles: h } = loadGameData().balance.world;
  const tiles = new Uint8Array(w * h);
  const expected = new Uint8Array(w * h).fill(TILE.wall);
  carveTerrain({ w, h, tiles }, WORLD_LAYOUT);

  for (const { terrain } of WORLD_LAYOUT.regions) {
    for (const { x0, x1, y0, y1, tile } of terrain) {
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) expected[y * w + x] = TILE[tile];
      }
    }
  }
  for (const { gate, relay, beacon } of WORLD_LAYOUT.regions) {
    for (const { x, y } of gate?.tiles ?? []) expected[y * w + x] = TILE.door;
    if (relay) expected[relay.y * w + relay.x] = TILE.fireBase;
    if (beacon) expected[beacon.y * w + beacon.x] = TILE.fireBase;
  }
  const { x, y } = WORLD_LAYOUT.campfire;
  expected[y * w + x] = TILE.fireBase;
  assert.deepEqual(tiles, expected);
});
