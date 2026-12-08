import assert from "node:assert/strict";
import { test } from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureSableScorpionfly.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("The snow scorpionfly uses two distinct original 12 × 7 indexed poses", () => {
  assert.equal(art.frames.length, 2);
  for (const frame of art.frames) {
    assert.equal(frame.length, 7);
    assert.ok(frame.every((row) => row.length === 12));
    assert.ok(
      frame.every((row) =>
        [...row].every(
          (pixel) => pixel === "." || Object.hasOwn(art.palette, pixel),
        ),
      ),
    );
  }
  assert.notDeepEqual(art.frames[0], art.frames[1]);
});

test("The Frost Ridge snow shelf shelters the full leap without overlapping objects", () => {
  const base = getTestSystems();
  const [tx, ty] = art.shelf;
  for (const seed of [undefined, 52, 53, 12345]) {
    const { world } = systemsForArena(base, seed);
    const tile = ty * world.widthTiles + tx;
    const x = (tx + 0.3) * world.tileSize;
    const y = (ty + 0.6) * world.tileSize;
    assert.equal(world.tiles[tile], TILE.snow);
    assert.equal(world.tiles[tile - world.widthTiles], TILE.wall);
    assert.equal(regionIdAt(world, x, y), art.region);
    assert.equal(blockedAt(world, {}, x, y, 2), false);
    assert.equal(blockedAt(world, {}, x + 7, y - 3, 2), false);
    for (const p of [...world.objectList, ...world.spawns.values()])
      assert.ok(Math.hypot(p.x - x, p.y - y) > world.tileSize);
  }
});
