import assert from "node:assert/strict";
import { test } from "node:test";
import { getSystems } from "@/core";
import art from "@/data/adventureChalkveilLichenMoth.json";
import { getWorld } from "@/systems/world/worldGen";
import { TILE } from "@/systems/world/worldTypes";

test("the lichen moth has two indexed wing poses and a vacant wall ledge", () => {
  const [x, y] = art.ledge;
  const world = getWorld(getSystems().data);
  const cell = y * world.widthTiles + x;
  assert.equal(world.tiles[cell], TILE.floor);
  assert.equal(world.tiles[cell - world.widthTiles], TILE.wall);
  assert.equal(
    world.objectList.some(
      (o) =>
        Math.floor(o.x / world.tileSize) === x &&
        Math.floor(o.y / world.tileSize) === y,
    ),
    false,
  );
  assert.equal(art.frames.length, 2);
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  for (const frame of art.frames) {
    assert.equal(frame.length, 8);
    for (const row of frame) {
      assert.equal(row.length, 13);
      assert.ok(
        [...row].every(
          (pixel) => pixel === "." || Object.hasOwn(art.palette, pixel),
        ),
      );
    }
  }
});
