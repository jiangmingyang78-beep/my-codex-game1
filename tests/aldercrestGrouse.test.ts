import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureAldercrestGrouse.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("the original grouse has three poses on a snow lane with woodland cover", () => {
  const { world } = getTestSystems();
  const [x, y] = art.lane;
  const base = y * world.widthTiles + x;
  assert.equal(
    regionIdAt(world, (x + 0.5) * world.tileSize, (y + 0.75) * world.tileSize),
    art.region,
  );
  assert.equal(world.tiles[base - world.widthTiles], TILE.tree);
  for (const dx of [-1, 0, 1]) assert.equal(world.tiles[base + dx], TILE.snow);
  assert.equal(new Set(art.frames.map((frame) => frame.join(""))).size, 3);
  for (const frame of art.frames) {
    assert.equal(frame.length, 13);
    for (const row of frame) {
      assert.equal(row.length, 20);
      assert.ok(
        [...row].every((px) => px === "." || Object.hasOwn(art.palette, px)),
      );
    }
  }
});
