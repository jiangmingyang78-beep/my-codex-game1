import assert from "node:assert/strict";
import { test } from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureReedbankMuskrat.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Muskrat has two equal-sized indexed poses with a planted tail and feet", () => {
  assert.equal(art.frames.length, 2);
  for (const frame of art.frames) {
    assert.equal(frame.length, 10);
    for (const row of frame) {
      assert.equal(row.length, 18);
      for (const pixel of row)
        assert.ok(pixel === "." || Object.hasOwn(art.palette, pixel));
    }
    assert.deepEqual(frame.slice(-3), art.frames[0].slice(-3));
  }
  assert.notDeepEqual(art.frames[0], art.frames[1]);
});

test("Muskrat's brook bank meets ice, is traversable and has no world object", () => {
  const base = getTestSystems();
  const [tx, ty] = art.bank;
  for (const seed of [undefined, 52, 53, 12345]) {
    const { world } = systemsForArena(base, seed);
    const index = ty * world.widthTiles + tx;
    assert.equal(world.tiles[index], TILE.bog);
    assert.equal(world.tiles[index - 1], TILE.ice);
    assert.equal(
      regionIdAt(
        world,
        (tx + 0.5) * world.tileSize,
        (ty + 0.625) * world.tileSize,
      ),
      art.region,
    );
    assert.equal(
      blockedAt(
        world,
        {},
        (tx + 0.5) * world.tileSize,
        (ty + 0.625) * world.tileSize,
        4,
      ),
      false,
    );
    assert.ok(
      !world.objectList.some(
        ({ x, y }) =>
          Math.floor(x / world.tileSize) === tx &&
          Math.floor(y / world.tileSize) === ty,
      ),
    );
  }
});
