import assert from "node:assert/strict";
import { test } from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureCopperthroatAccentor.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("The accentor feeds on the north shelf beside the Ice Gorge trail", () => {
  const systems = getTestSystems();
  for (const seed of [52, 53, 12345]) {
    const { world } = systemsForArena(systems, seed);
    const [tx, ty] = art.ledge;
    const { tileSize, widthTiles, tiles } = world;
    const cell = ty * widthTiles + tx;
    const x = (tx + 0.5) * tileSize;
    const y = (ty + 0.875) * tileSize;
    assert.equal(tiles[cell], TILE.snow);
    assert.equal(tiles[cell - widthTiles], TILE.wall);
    assert.equal(tiles[cell + widthTiles * 2], TILE.path);
    assert.equal(regionIdAt(world, x, y), art.region);
    assert.equal(blockedAt(world, {}, x, y, 5), false);
    assert.equal(blockedAt(world, {}, x, y + 2 * tileSize, 5), false);
  }
});

test("Original accentor poses lower the beak without shifting its feet", () => {
  const [watch, peck] = art.frames;
  assert.equal(art.frames.length, 2);
  assert.notDeepEqual(watch, peck);
  assert.equal(watch.at(-1), peck.at(-1));
  assert.match(watch[2], /6/);
  assert.match(peck[6], /6/);
  for (const frame of art.frames) {
    assert.equal(frame.length, 9);
    for (const row of frame) {
      assert.equal(row.length, 14);
      assert.ok(
        [...row].every((p) => p === "." || Object.hasOwn(art.palette, p)),
      );
    }
  }
});
