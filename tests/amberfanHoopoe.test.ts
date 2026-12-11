import assert from "node:assert/strict";
import { test } from "node:test";
import art from "@/data/adventureAmberfanHoopoe.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("the Old Trade Route hoopoe fans an original crest without moving its feet", () => {
  const { world } = getTestSystems();
  const [x, y] = art.tile;
  assert.equal(world.tiles[y * world.widthTiles + x], TILE.floor);
  assert.equal(
    regionIdAt(world, (x + 0.5) * world.tileSize, (y + 0.5) * world.tileSize),
    art.region,
  );
  assert.notDeepEqual(art.frames[0].slice(0, 3), art.frames[1].slice(0, 3));
  assert.deepEqual(art.frames[0].slice(3), art.frames[1].slice(3));
  for (const frame of art.frames) {
    assert.equal(frame.length, 11);
    assert.ok(
      frame.every(
        (row) =>
          row.length === 17 &&
          [...row].every((p) => p === "." || Object.hasOwn(art.palette, p)),
      ),
    );
  }
});
