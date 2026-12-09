import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventurePearlthroatDipper.json";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("the Pearlthroat Dipper has a snowy marsh bank and two grounded poses", () => {
  const { world } = getTestSystems();
  const [x, y] = art.bank;
  const region = world.regions.find((region) => region.id === art.region);
  assert.ok(region);
  assert.ok(x >= region.x0 && x <= region.x1);
  assert.ok(y >= region.y0 && y + 1 <= region.y1);
  const i = y * world.widthTiles + x;
  assert.equal(world.tiles[i], TILE.snow);
  assert.equal(world.tiles[i + world.widthTiles], TILE.bog);
  assert.equal(art.frames.length, 2);
  for (const frame of art.frames) {
    assert.equal(frame.length, 10);
    assert.ok(frame.every((row) => row.length === 14));
    assert.ok([...frame.join("")].every((p) => p === "." || p in art.palette));
    assert.ok(frame.join("").includes("WW"));
  }
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  assert.deepEqual(art.frames[0].slice(-2), art.frames[1].slice(-2));
});
