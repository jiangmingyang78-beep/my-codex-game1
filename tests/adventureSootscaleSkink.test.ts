import assert from "node:assert/strict";
import { test } from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureSootscaleSkink.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Sootscale Skink basks on a clear trail tile just southeast of the charred wagon", () => {
  const systems = getTestSystems();
  for (const seed of [52, 53, 12345]) {
    const { world } = systemsForArena(systems, seed);
    const [tx, ty] = art.tile;
    const x = (tx + 0.5) * world.tileSize;
    const y = (ty + 0.75) * world.tileSize;
    assert.equal(world.tiles[ty * world.widthTiles + tx], TILE.floor);
    assert.equal(regionIdAt(world, x, y), art.region);
    assert.equal(blockedAt(world, {}, x, y, 5), false);
    const wagon = world.objectList.find(
      ({ id }) => id === "corvus_fire_cloak_log",
    );
    assert.ok(wagon);
    assert.equal(x - wagon.x, world.tileSize);
    assert.ok(y - wagon.y > 0 && y - wagon.y <= 2 * world.tileSize);
  }
});

test("original 18×8 Skink poses use the indexed palette and lift the head", () => {
  const [bask, alert] = art.frames;
  for (const frame of [bask, alert]) {
    assert.equal(frame.length, 8);
    for (const row of frame) {
      assert.equal(row.length, 18);
      for (const pixel of row) assert.ok(pixel === "." || pixel in art.palette);
    }
  }
  assert.notDeepEqual(bask, alert);
  assert.match(bask[2], /6/);
  assert.match(alert[1], /6/);
});
