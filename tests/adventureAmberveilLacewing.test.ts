import assert from "node:assert/strict";
import { test } from "node:test";
import art from "@/data/adventureAmberveilLacewing.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Amberveil Lacewing artwork fits a sheltered ledge without replacing terrain or loot", () => {
  const { world } = getTestSystems();
  const [x, y] = art.eave;
  const cell = y * world.widthTiles + x;
  const px = (x + 0.5) * world.tileSize;
  const py = (y + 0.875) * world.tileSize;
  assert.equal(regionIdAt(world, px, py), art.region);
  assert.equal(world.tiles[cell], TILE.snow);
  assert.equal(world.tiles[cell + world.widthTiles], TILE.wall);
  assert.ok(
    !world.objectList.some(
      (object) => Math.hypot(object.x - px, object.y - py) < world.tileSize,
    ),
  );
  for (const rows of [art.closed, art.open]) {
    assert.equal(rows.length, 7);
    for (const row of rows) assert.equal(row.length, 13);
    for (const color of rows.join("")) {
      assert.ok(color === "." || Object.hasOwn(art.palette, color));
    }
  }
  assert.notDeepEqual(art.closed, art.open);
  assert.equal(art.closed.at(-1), art.open.at(-1));
});
