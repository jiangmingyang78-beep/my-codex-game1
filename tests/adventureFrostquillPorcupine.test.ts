import assert from "node:assert/strict";
import { test } from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureFrostquillPorcupine.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Frostquill frames share feet and an original indexed palette", () => {
  assert.equal(art.frames.length, 2);
  for (const frame of art.frames) {
    assert.equal(frame.length, 11);
    assert.ok(frame.every((row) => row.length === 16));
    assert.ok(
      frame.every((row) =>
        [...row].every((pixel) => pixel === "." || Object.hasOwn(art.palette, pixel)),
      ),
    );
    assert.equal(frame[10], "....DD..DD......");
  }
  assert.notDeepEqual(art.frames[0], art.frames[1]);
});

test("Frostquill uses an empty snowy bank tile beside a pine", () => {
  const base = getTestSystems();
  const [tx, ty] = art.tree;
  for (const seed of [undefined, 52, 53, 12345]) {
    const { world } = systemsForArena(base, seed);
    const region = world.regions.find(({ id }) => id === art.region);
    assert.ok(region && tx >= region.x0 && tx + 1 <= region.x1);
    assert.ok(ty >= region.y0 && ty <= region.y1);
    const tree = ty * world.widthTiles + tx;
    assert.equal(world.tiles[tree], TILE.tree);
    assert.equal(world.tiles[tree + 1], TILE.snow);
    const x = (tx + 2.5) * world.tileSize;
    const y = (ty + 0.5) * world.tileSize;
    assert.equal(regionIdAt(world, x, y), art.region);
    assert.equal(blockedAt(world, {}, x, y, 5), false);
    assert.ok(!world.objectList.some(({ x, y }) =>
      Math.floor(x / world.tileSize) === tx + 1 &&
      Math.floor(y / world.tileSize) === ty
    ));
  }
});
