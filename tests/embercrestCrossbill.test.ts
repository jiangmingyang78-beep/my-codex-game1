import assert from "node:assert/strict";
import { test } from "node:test";
import { createSystems } from "@/core/systems";
import art from "@/data/adventureEmbercrestCrossbill.json";
import { TILE } from "@/systems/world/worldTypes";

test("The crossbill feeds beside a real Old Mill conifer and uses two valid pixel frames", () => {
  const { world } = createSystems();
  const [x, y] = art.perchTree;
  const row = y * world.widthTiles;
  assert.equal(world.tiles[row + x], TILE.tree);
  assert.equal(world.tiles[row + x + 1], TILE.snow);
  assert.equal(world.tiles[row + x + 2], TILE.snow);
  assert.ok(
    world.regions.some(
      (r) =>
        r.id === art.region &&
        x >= r.x0 &&
        x + 2 <= r.x1 &&
        y >= r.y0 &&
        y <= r.y1,
    ),
  );
  assert.equal(art.frames.length, 2);
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  for (const frame of art.frames) {
    assert.equal(frame.length, 10);
    for (const row of frame) {
      assert.equal(row.length, 12);
      for (const pixel of row) {
        assert.ok(pixel === "." || Object.hasOwn(art.palette, pixel));
      }
    }
  }
});
