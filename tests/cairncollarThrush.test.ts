import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureCairncollarThrush.json";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Cairncollar Thrush uses an empty snow shelf and two original collar poses", () => {
  const { world } = getTestSystems();
  const [x, y] = art.shelf;
  const at = y * world.widthTiles + x;
  assert.equal(world.tiles[at], TILE.snow);
  assert.equal(world.tiles[at - world.widthTiles], TILE.wall);
  assert.equal(world.tiles[at + 2 * world.widthTiles], TILE.path);
  assert.ok(!world.objectList.some((obj) =>
    Math.floor(obj.x / world.tileSize) === x &&
    Math.floor(obj.y / world.tileSize) === y,
  ));
  for (const frame of art.frames) {
    assert.equal(frame.length, 11);
    assert.ok(frame.every((row) => row.length === 17));
    assert.match(frame.join(""), /WW/);
    assert.ok([...frame.join("")].every((pixel) => pixel === "." || Object.hasOwn(art.palette, pixel)));
  }
  assert.notDeepEqual(art.frames[0], art.frames[1]);
});
