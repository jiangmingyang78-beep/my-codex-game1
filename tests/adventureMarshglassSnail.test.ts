import assert from "node:assert/strict";
import { test } from "node:test";
import { createSystems } from "@/core/systems";
import art from "@/data/adventureMarshglassSnail.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";

test("the snail rests on real bog mud next to the Herbalist Hollow trail", () => {
  const { world } = createSystems();
  const { tileX: x, tileY: y } = art;
  const at = y * world.widthTiles + x;
  assert.equal(world.tiles[at], TILE.bog);
  assert.equal(world.tiles[at + 1], TILE.path);
  assert.equal(
    regionIdAt(world, (x + 1.5) * world.tileSize, (y + 0.5) * world.tileSize),
    "herbalist_hollow",
  );
});

test("the two original snail frames retain the shell and fit within one bog tile", () => {
  for (const rows of [art.rest, art.glide]) {
    assert.equal(rows.length, 8);
    for (const row of rows) {
      assert.equal(row.length, 12);
      for (const pixel of row) assert.ok(pixel === "." || pixel in art.palette);
    }
  }
  assert.deepEqual(art.rest.slice(0, 6), art.glide.slice(0, 6));
  assert.notDeepEqual(art.rest, art.glide);
});
