import assert from "node:assert/strict";
import { test } from "node:test";
import art from "@/data/adventurePineglassWaterStrider.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Pineglass Water Strider's two original poses stay over an empty bog lane", () => {
  const { world } = getTestSystems();
  const [x, y] = art.pool;
  for (const tileX of [x, x + 1]) {
    const px = (tileX + 0.5) * world.tileSize;
    const py = (y + 0.5) * world.tileSize;
    assert.equal(world.tiles[y * world.widthTiles + tileX], TILE.bog);
    assert.equal(regionIdAt(world, px, py), art.region);
    assert.ok(
      !world.objectList.some((object) => object.x === px && object.y === py),
    );
  }
  assert.equal(art.frames.length, 2);
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  for (const pose of art.frames) {
    assert.equal(pose.length, 9);
    for (const row of pose) {
      assert.equal(row.length, 15);
      assert.ok(
        [...row].every(
          (pixel) => pixel === "." || Object.hasOwn(art.palette, pixel),
        ),
      );
    }
  }
});
