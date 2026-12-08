import assert from "node:assert/strict";
import { test } from "node:test";
import art from "@/data/adventureSilveroarBoatman.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Silveroar Boatman has distinct 11×7 rowing poses on a continuous ice lane", () => {
  const { world } = getTestSystems();
  const [x, y] = art.ice;
  const i = y * world.widthTiles + x;
  assert.equal(world.tiles[i], TILE.ice);
  assert.equal(world.tiles[i + 1], TILE.ice);
  assert.equal(
    regionIdAt(world, (x + 0.5) * world.tileSize, (y + 0.5) * world.tileSize),
    art.region,
  );
  assert.equal(art.frames.length, 2);
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  assert.equal(art.frames[0][3], art.frames[1][3]);
  for (const pose of art.frames) {
    assert.equal(pose.length, 7);
    for (const row of pose) {
      assert.equal(row.length, 11);
      assert.ok(
        [...row].every((p) => p === "." || Object.hasOwn(art.palette, p)),
      );
    }
  }
});
