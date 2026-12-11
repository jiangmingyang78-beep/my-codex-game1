import assert from "node:assert/strict";
import { test } from "node:test";
import { createSystems } from "@/core/systems";
import art from "@/data/adventureSootgoldSalamander.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";

test("Sootgold Salamander uses a real Frost Bog mud bank and only its tail pixels change", () => {
  const { world } = createSystems();
  const [x, y] = art.mud;
  const at = y * world.widthTiles + x;
  assert.equal(world.tiles[at], TILE.bog);
  assert.equal(world.tiles[at + world.widthTiles], TILE.path);
  assert.equal(regionIdAt(world, (x + 0.5) * world.tileSize, (y + 1.5) * world.tileSize), art.region);
  const [still, tail] = art.frames;
  for (const frame of art.frames) {
    assert.equal(frame.length, 8);
    for (const row of frame) {
      assert.equal(row.length, 17);
      for (const c of row) assert.ok(c === "." || c in art.palette);
    }
  }
  assert.deepEqual(still.map((row) => row.slice(7)), tail.map((row) => row.slice(7)));
  assert.notDeepEqual(still, tail);
});
