import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureSnowmantleGoshawk.json";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Snowmantle's original poses fit the empty snowy edge by Frozen Brook", () => {
  const { world } = getTestSystems();
  const [x, y] = art.tile;
  const index = y * world.widthTiles + x;
  assert.equal(world.tiles[index], TILE.snow);
  assert.equal(world.tiles[index - 2 * world.widthTiles], TILE.tree);
  assert.ok(
    !world.objectList.some(
      (obj) =>
        Math.floor(obj.x / world.tileSize) === x &&
        Math.floor(obj.y / world.tileSize) === y,
    ),
  );
  for (const frame of [art.watch, art.scan]) {
    assert.equal(frame.length, 17);
    for (const row of frame) {
      assert.equal(row.length, 16);
      for (const pixel of row)
        assert.ok(pixel === "." || Object.hasOwn(art.palette, pixel));
    }
  }
  assert.notDeepEqual(art.watch, art.scan);
  assert.deepEqual(art.watch.slice(6), art.scan.slice(6));
});
