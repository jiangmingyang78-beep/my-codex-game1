import assert from "node:assert/strict";
import { test } from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureFrostveinLeafhopper.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Frostvein Leafhopper has a valid bog shoulder in four stamped worlds and the base map", () => {
  const { world } = getTestSystems();
  const [x, y] = art.bank;
  const cell = y * world.widthTiles + x;
  for (const seed of [undefined, 42, 52, 53, 12345]) {
    const stamped = systemsForArena(getTestSystems(), seed).world;
    assert.equal(stamped.tiles[cell], TILE.bog);
    assert.equal(stamped.tiles[cell - 1], TILE.path);
  }
  assert.equal(
    regionIdAt(world, (x + 0.5) * world.tileSize, (y + 0.5) * world.tileSize),
    art.region,
  );
  assert.equal(art.frames.length, 2);
  for (const frame of art.frames) {
    assert.equal(frame.length, 7);
    for (const row of frame) {
      assert.equal(row.length, 11);
      for (const pixel of row)
        assert.ok(pixel === "." || Object.hasOwn(art.palette, pixel));
    }
  }
  assert.notDeepEqual(art.frames[0], art.frames[1]);
});
