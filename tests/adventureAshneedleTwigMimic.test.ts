import assert from "node:assert/strict";
import { test } from "node:test";
import art from "@/data/adventureAshneedleTwigMimic.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Ashneedle Twig Mimic holds two original twig poses on the Wreck floor edge", () => {
  const { world } = getTestSystems();
  const [x, y] = art.plank;
  const cell = y * world.widthTiles + x;
  assert.equal(world.tiles[cell], TILE.floor);
  assert.equal(world.tiles[cell + 1], TILE.snow);
  const px = (x + 0.5) * world.tileSize;
  const py = (y + 0.5) * world.tileSize;
  assert.equal(regionIdAt(world, px, py), art.region);
  assert.ok(!world.objectList.some((o) => o.x === px && o.y === py));
  assert.equal(art.frames.length, 2);
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  for (const frame of art.frames) {
    assert.equal(frame.length, 15);
    for (const row of frame) {
      assert.equal(row.length, 12);
      assert.ok(
        [...row].every((ch) => ch === "." || Object.hasOwn(art.palette, ch)),
      );
    }
  }
});
