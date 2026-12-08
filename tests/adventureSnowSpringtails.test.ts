import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureSnowSpringtails.json";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Snow Springtail art fits three open spots on the Fireside Woods snowbank", () => {
  const { world } = getTestSystems();
  const [x, y] = art.tile;
  assert.equal(world.tiles[y * world.widthTiles + x], TILE.snow);
  assert.ok(
    !world.objectList.some(
      (obj) =>
        Math.floor(obj.x / world.tileSize) === x &&
        Math.floor(obj.y / world.tileSize) === y,
    ),
  );
  assert.equal(art.frame.length, 4);
  for (const row of art.frame) {
    assert.equal(row.length, 6);
    for (const pixel of row)
      assert.ok(pixel === "." || Object.hasOwn(art.palette, pixel));
  }
  assert.equal(new Set(art.offsets.map(String)).size, 3);
  assert.ok(
    art.offsets.every(([dx, dy]) => Math.abs(dx) < 8 && Math.abs(dy) < 8),
  );
});
