import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureRustcrestMerganser.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Rustcrest Merganser's resting and preening poses fit the eastern ice bank", () => {
  const { world } = getTestSystems();
  const [tx, ty] = art.bank;
  const index = ty * world.widthTiles + tx;
  const x = (tx + 0.5) * world.tileSize;
  const y = (ty + 0.625) * world.tileSize;
  assert.equal(world.tiles[index], TILE.snow);
  assert.equal(world.tiles[index - 1], TILE.ice);
  assert.equal(regionIdAt(world, x, y), art.region);
  assert.ok(!world.objectList.some((o) => Math.hypot(o.x - x, o.y - y) < 16));
  assert.equal(art.frames.length, 2);
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  assert.equal(art.frames[0][9], art.frames[1][9]);
  for (const frame of art.frames) {
    assert.equal(frame.length, 10);
    for (const row of frame) {
      assert.equal(row.length, 15);
      assert.ok(
        [...row].every((p) => p === "." || Object.hasOwn(art.palette, p)),
      );
    }
  }
});
