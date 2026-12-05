import assert from "node:assert/strict";
import { test } from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureFrostbarkNuthatch.json";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Frostbark uses two original ten-pixel poses on an existing pine", () => {
  assert.equal(art.frames.length, 2);
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  for (const frame of art.frames) {
    assert.equal(frame.length, 10);
    assert.ok(frame.every((row) => row.length === 10));
    assert.ok(frame.every((row) =>
      [...row].every((pixel) => pixel === "." || Object.hasOwn(art.palette, pixel)),
    ));
  }
  const base = getTestSystems();
  const [tx, ty] = art.tree;
  for (const seed of [undefined, 52, 53]) {
    const { world } = systemsForArena(base, seed);
    const region = world.regions.find(({ id }) => id === art.region);
    assert.ok(region && tx >= region.x0 && tx <= region.x1);
    assert.ok(ty >= region.y0 && ty <= region.y1);
    assert.equal(world.tiles[ty * world.widthTiles + tx], TILE.tree);
  }
});
