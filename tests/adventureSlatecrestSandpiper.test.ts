import assert from "node:assert/strict";
import { test } from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureSlatecrestSandpiper.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Slatecrest Sandpiper probes bog mud beside a real Herbalist Hollow path", () => {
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
    assert.equal(frame.length, 12);
    for (const row of frame) {
      assert.equal(row.length, 19);
      for (const pixel of row)
        assert.ok(pixel === "." || Object.hasOwn(art.palette, pixel));
    }
  }
  assert.deepEqual(art.frames[0].slice(10), art.frames[1].slice(10));
  assert.notDeepEqual(art.frames[0], art.frames[1]);
});
