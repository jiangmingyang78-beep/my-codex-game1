import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureSlateglintSnowfinch.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Slateglint Snowfinch has a fixed-foot animation on an open Beacon ledge", () => {
  const { world } = getTestSystems();
  const [tx, ty] = art.ledge;
  const { tileSize, widthTiles, tiles } = world;
  const cell = ty * widthTiles + tx;
  assert.equal(tiles[cell], TILE.floor);
  assert.equal(tiles[cell - widthTiles], TILE.wall);
  const x = (tx + 0.5) * tileSize;
  const y = (ty + 0.625) * tileSize;
  assert.equal(regionIdAt(world, x, y), art.region);
  assert.equal(blockedAt(world, {}, x, y + tileSize, 5), false);
  assert.equal(new Set(art.frames.map((frame) => frame.join(""))).size, 3);
  for (const frame of art.frames) {
    assert.equal(frame.length, 9);
    assert.equal(frame[8], art.frames[0][8]);
    for (const row of frame) {
      assert.equal(row.length, 15);
      assert.ok(
        [...row].every((p) => p === "." || Object.hasOwn(art.palette, p)),
      );
    }
  }
});
