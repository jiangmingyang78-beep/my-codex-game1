import assert from "node:assert/strict";
import { test } from "node:test";
import art from "@/data/adventureTincrestSturgeon.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Tincrest Sturgeon keeps an armored silhouette over two Frozen Brook ice cells", () => {
  const { world } = getTestSystems();
  const [tx, ty] = art.shoal;
  const { widthTiles, tiles, tileSize } = world;
  const at = ty * widthTiles + tx;
  assert.equal(tiles[at], TILE.ice);
  assert.equal(tiles[at - widthTiles], TILE.ice);
  assert.equal(
    regionIdAt(world, (tx + 0.5) * tileSize, (ty + 0.5) * tileSize),
    art.region,
  );
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  for (const pose of art.frames) {
    assert.equal(pose.length, 9);
    assert.equal(pose[3].match(/T/g)?.length, 3);
    assert.ok(
      pose.every((row) => row.length === 19 && /^[.DBSTLE]+$/.test(row)),
    );
  }
});
