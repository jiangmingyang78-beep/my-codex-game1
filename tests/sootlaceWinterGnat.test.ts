import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureSootlaceWinterGnat.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Sootlace Winter Gnat uses three 15 by 9 poses at the Caravan snow edge", () => {
  const { world } = getTestSystems();
  const [tx, ty] = art.edge;
  const { tileSize, widthTiles, tiles } = world;
  const cell = ty * widthTiles + tx;
  assert.equal(tiles[cell], TILE.snow);
  assert.equal(tiles[cell + 1], TILE.floor);
  const x = (tx + 0.5) * tileSize;
  const y = (ty + 0.625) * tileSize;
  assert.equal(regionIdAt(world, x, y), art.region);
  assert.equal(blockedAt(world, {}, x, y + tileSize, 5), false);
  assert.equal(new Set(art.frames.map((frame) => frame.join(""))).size, 3);
  for (const frame of art.frames) {
    assert.equal(frame.length, 9);
    for (const row of frame) {
      assert.equal(row.length, 15);
      assert.ok(
        [...row].every((p) => p === "." || Object.hasOwn(art.palette, p)),
      );
    }
  }
});
