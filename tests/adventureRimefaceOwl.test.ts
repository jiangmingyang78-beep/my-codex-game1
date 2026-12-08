import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureRimefaceOwl.json";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("The two Rimeface Owl poses use the existing snow-pine perch and bounded art", () => {
  const { world } = getTestSystems();
  const [x, y] = art.tree;
  assert.equal(world.tiles[y * world.widthTiles + x], TILE.tree);
  assert.equal(world.tiles[y * world.widthTiles + x + 1], TILE.snow);
  assert.equal(art.frames.length, 2);
  assert.equal(
    art.frames[0].filter((row, i) => row !== art.frames[1][i]).length,
    1,
  );
  for (const frame of art.frames) {
    assert.equal(frame.length, 11);
    for (const row of frame) {
      assert.equal(row.length, 11);
      for (const pixel of row)
        assert.ok(pixel === "." || Object.hasOwn(art.palette, pixel));
    }
  }
});
