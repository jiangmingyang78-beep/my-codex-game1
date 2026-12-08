import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureAmbercrestWaxwing.json";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Ambercrest's authored silhouettes fit the confirmed snow perch by Red Berries", () => {
  const { world } = getTestSystems();
  const [tx, ty] = art.tree;
  const i = ty * world.widthTiles + tx;
  assert.equal(world.tiles[i], TILE.tree);
  const [px, py] = art.perch;
  assert.equal(world.tiles[py * world.widthTiles + px], TILE.snow);
  assert.ok(
    !world.objectList.some(
      ({ x, y }) =>
        Math.floor(x / world.tileSize) === px &&
        Math.floor(y / world.tileSize) === py,
    ),
  );
  const node = world.objects.get(art.forageNode);
  assert.equal(node?.itemId, "berry");
  assert.equal(node.x, (tx + 0.5) * world.tileSize);
  assert.equal(node.y, (ty + 2.5) * world.tileSize);
  assert.equal(node.yield, 1);
  assert.equal(art.frames.length, 2);
  for (const frame of art.frames) {
    assert.equal(frame.length, 9);
    for (const row of frame) {
      assert.equal(row.length, 13);
      for (const pixel of row)
        assert.ok(pixel === "." || Object.hasOwn(art.palette, pixel));
    }
  }
  assert.notDeepEqual(art.frames[0], art.frames[1]);
});
