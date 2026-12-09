import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureBlueglassIceWorm.json";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Blueglass Ice Worm has two original poses on the northern ice seam", () => {
  const { world } = getTestSystems();
  const [x, y] = art.ice;
  const region = world.regions.find((region) => region.id === art.region);
  assert.ok(region);
  assert.ok(
    x > region.x0 && x <= region.x1 && y >= region.y0 && y <= region.y1,
  );
  const i = y * world.widthTiles + x;
  assert.equal(world.tiles[i], TILE.ice);
  assert.equal(world.tiles[i - 1], TILE.snow);
  assert.equal(art.frames.length, 2);
  for (const frame of art.frames) {
    assert.equal(frame.length, 7);
    assert.ok(frame.every((row) => row.length === 13));
    assert.ok([...frame.join("")].every((p) => p === "." || p in art.palette));
  }
  assert.notDeepEqual(art.frames[0], art.frames[1]);
});
