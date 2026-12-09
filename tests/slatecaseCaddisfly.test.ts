import assert from "node:assert/strict";
import { test } from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureSlatecaseCaddisfly.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("the stone case stays fixed inside both original 12×8 poses", () => {
  assert.equal(art.frames.length, 2);
  const [tuck, reach] = art.frames;
  for (const frame of art.frames) {
    assert.equal(frame.length, 8);
    for (const row of frame) {
      assert.equal(row.length, 12);
      assert.ok(
        [...row].every((p) => p === "." || Object.hasOwn(art.palette, p)),
      );
    }
  }
  assert.notDeepEqual(tuck, reach);
  assert.deepEqual(
    tuck.map((row) => row.slice(0, 8)),
    reach.map((row) => row.slice(0, 8)),
  );
});

test("the ice edge and approach stay in Frozen Brook across the authored lane", () => {
  const [tx, ty] = art.ice;
  for (const seed of [undefined, 52, 53, 12345]) {
    const { world } = systemsForArena(getTestSystems(), seed);
    const tile = ty * world.widthTiles + tx;
    const x = (tx + 0.5) * world.tileSize;
    const y = (ty + 0.5) * world.tileSize;
    assert.equal(world.tiles[tile], TILE.ice);
    assert.equal(world.tiles[tile + world.widthTiles], TILE.snow);
    assert.equal(regionIdAt(world, x, y), art.region);
    assert.equal(regionIdAt(world, x, y + 32), art.region);
    assert.equal(blockedAt(world, {}, x, y + 32, 5), false);
  }
});
