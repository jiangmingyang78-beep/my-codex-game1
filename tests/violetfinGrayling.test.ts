import assert from "node:assert/strict";
import test from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureVioletfinGrayling.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("the original grayling holds below western brook ice beside a walkable bank", () => {
  const [tx, ty] = art.pool;
  const systems = getTestSystems();
  for (const seed of [52, 53, 12345]) {
    const { world } = systemsForArena(systems, seed);
    const { widthTiles, tileSize, tiles } = world;
    const middle = ty * widthTiles + tx;
    assert.equal(tiles[middle], TILE.ice);
    assert.equal(tiles[middle - 1], TILE.ice);
    assert.equal(
      regionIdAt(world, (tx + 0.5) * tileSize, (ty + 0.5) * tileSize),
      art.region,
    );
    assert.equal(
      blockedAt(world, {}, 55.5 * tileSize, 68.5 * tileSize, 5),
      false,
    );
  }
  assert.equal(art.frames.length, 2);
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  for (const frame of art.frames) {
    assert.equal(frame.length, 8);
    assert.match(
      frame[1],
      /vhv/,
      "both frames retain the distinctive tall sail",
    );
    for (const row of frame) {
      assert.equal(row.length, 17);
      assert.ok(
        [...row].every((px) => px === "." || Object.hasOwn(art.palette, px)),
      );
    }
  }
});
