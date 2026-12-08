import assert from "node:assert/strict";
import test from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureAshstripeBadger.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Ashstripe Badger frames fit the same pixel footprint and palette", () => {
  assert.equal(art.frames.length, 2);
  for (const frame of art.frames) {
    assert.equal(frame.length, 9);
    for (const row of frame) {
      assert.equal(row.length, 16);
      assert.ok(
        [...row].every(
          (pixel) => pixel === "." || Object.hasOwn(art.palette, pixel),
        ),
      );
    }
  }
  assert.notDeepEqual(art.frames[0], art.frames[1]);
});

test("the badger's snowbank stays clear across Adventure seeds", () => {
  const base = getTestSystems();
  const [tx, ty] = art.bank;
  for (const seed of [undefined, 52, 53, 12345]) {
    const { world } = systemsForArena(base, seed);
    const tile = ty * world.widthTiles + tx;
    assert.equal(world.tiles[tile], TILE.snow);
    const x = (tx + 0.5) * world.tileSize;
    const y = (ty + 0.75) * world.tileSize;
    assert.equal(regionIdAt(world, x, y), art.region);
    assert.equal(blockedAt(world, {}, x, y, 5), false);
    assert.equal(blockedAt(world, {}, x + 48, y, 5), false);
    assert.ok(
      !world.objectList.some(
        (object) =>
          Math.floor(object.x / world.tileSize) === tx &&
          Math.floor(object.y / world.tileSize) === ty,
      ),
    );
  }
});
