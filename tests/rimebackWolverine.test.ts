import assert from "node:assert/strict";
import { test } from "node:test";
import art from "@/data/adventureRimebackWolverine.json";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Rimeback Wolverine has two valid palette poses on the Ice Gorge shelf", () => {
  const { world } = getTestSystems();
  const [x, y] = art.tile;
  const east = x + 1;
  const region = world.regions.find(({ id }) => id === art.region);
  assert.ok(region);
  assert.ok(x >= region.x0 && east <= region.x1);
  assert.ok(y >= region.y0 && y <= region.y1);
  for (const tx of [x, east]) {
    assert.equal(world.tiles[y * world.widthTiles + tx], TILE.snow);
    const occupied = world.objectList.some(
      (object) =>
        Math.floor(object.x / world.tileSize) === tx &&
        Math.floor(object.y / world.tileSize) === y,
    );
    assert.equal(occupied, false);
  }
  assert.equal(art.frames.length, 2);
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  for (const frame of art.frames) {
    assert.equal(frame.length, 13);
    for (const row of frame) {
      assert.equal(row.length, 22);
      for (const cell of row) {
        assert.ok(cell === "." || Object.hasOwn(art.palette, cell));
      }
    }
  }
});
