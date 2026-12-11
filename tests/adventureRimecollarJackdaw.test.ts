import assert from "node:assert/strict";
import { test } from "node:test";
import art from "@/data/adventureRimecollarJackdaw.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("the tiny Old Mill jackdaw uses a non-walkable beam and keeps its feet planted", () => {
  const { world } = getTestSystems();
  const [x, y] = art.beam;
  const { tileSize: size, widthTiles, tiles } = world;
  assert.equal(
    regionIdAt(world, (x + 0.5) * size, (y + 0.5) * size),
    art.region,
  );
  assert.equal(tiles[y * widthTiles + x], TILE.wall);
  assert.equal(tiles[(y + 1) * widthTiles + x], TILE.floor);
  assert.equal(
    blockedAt(world, {}, (x + 0.5) * size, (y + 2.5) * size, 5),
    false,
  );
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  assert.equal(art.frames[0][8], art.frames[1][8]);
  for (const frame of art.frames) {
    assert.equal(frame.length, 9);
    assert.ok(
      frame.every((row) => row.length === 13 && /^[.DBCSEF]+$/.test(row)),
    );
  }
});
