import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureCranberryRedpoll.json";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Cranberry Redpoll uses two distinct indexed poses with stationary feet", () => {
  const palette = new Set([".", ...Object.keys(art.palette)]);
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  for (const frame of art.frames) {
    assert.equal(frame.length, 10);
    assert.equal(frame.at(-1), ".....D.D...");
    assert.ok(frame.some((line) => line.includes("R")));
    for (const line of frame) {
      assert.equal(line.length, 11);
      assert.ok([...line].every((pixel) => palette.has(pixel)));
    }
  }
});

test("The Old Mill perch is a real pine beside the cleared path", () => {
  const { world } = getTestSystems();
  const [tx, ty] = art.tree;
  const tile = (x: number, y: number) => world.tiles[y * world.widthTiles + x];
  assert.equal(tile(tx, ty), TILE.tree);
  assert.equal(tile(tx, ty + 1), TILE.snow);
  assert.equal(tile(tx, ty + 2), TILE.path);
  const region = world.regions.find((region) => region.id === art.region);
  assert.ok(region && tx >= region.x0 && tx <= region.x1);
  assert.ok(ty >= region.y0 && ty <= region.y1);
  assert.ok(
    !world.objectList.some(
      (object) =>
        Math.floor(object.x / world.tileSize) === tx &&
        Math.floor(object.y / world.tileSize) === ty,
    ),
  );
});
