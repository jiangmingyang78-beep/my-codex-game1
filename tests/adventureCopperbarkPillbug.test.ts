import assert from "node:assert/strict";
import { test } from "node:test";
import art from "@/data/adventureCopperbarkPillbug.json";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("the ambient pillbug uses two original 13 by 9 poses at the Old Mill wall", () => {
  const { world } = getTestSystems();
  const [x, y] = art.tile;
  const region = world.regions.find(({ id }) => id === art.region);
  assert.ok(region);
  assert.ok(
    x >= region.x0 && x <= region.x1 && y >= region.y0 && y <= region.y1,
  );
  const cell = y * world.widthTiles + x;
  assert.equal(world.tiles[cell], TILE.snow);
  assert.equal(world.tiles[cell - 1], TILE.wall);
  assert.equal(
    world.objectList.some(
      (object) =>
        Math.floor(object.x / world.tileSize) === x &&
        Math.floor(object.y / world.tileSize) === y,
    ),
    false,
  );

  const [open, curled] = art.frames;
  assert.equal(art.frames.length, 2);
  for (const frame of art.frames) {
    assert.equal(frame.length, 9);
    for (const row of frame) {
      assert.equal(row.length, 13);
      for (const token of row) {
        assert.ok(token === "." || Object.hasOwn(art.palette, token));
      }
    }
  }
  const width = (frame: readonly string[]) =>
    Math.max(...frame.map((row) => row.replaceAll(".", "").length));
  assert.ok(width(curled) < width(open));
});
