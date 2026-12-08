import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureBarkstripeChipmunk.json";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Barkstripe's two original frames fit the unoccupied snowy tree edge", () => {
  const { world } = getTestSystems();
  const [x, y] = art.tile;
  const i = y * world.widthTiles + x;
  assert.equal(world.tiles[i], TILE.snow);
  assert.equal(world.tiles[i - world.widthTiles], TILE.tree);
  assert.ok(
    !world.objectList.some(
      (item) =>
        Math.floor(item.x / world.tileSize) === x &&
        Math.floor(item.y / world.tileSize) === y,
    ),
  );
  assert.equal(art.frames.length, 2);
  for (const frame of art.frames) {
    assert.equal(frame.length, 10);
    for (const row of frame) {
      assert.equal(row.length, 15);
      for (const pixel of row)
        assert.ok(pixel === "." || Object.hasOwn(art.palette, pixel));
    }
  }
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  assert.equal(art.frames[0][9], art.frames[1][9]);
});
