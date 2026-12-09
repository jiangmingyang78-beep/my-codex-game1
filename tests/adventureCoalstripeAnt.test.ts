import assert from "node:assert/strict";
import { test } from "node:test";
import art from "@/data/adventureCoalstripeCarpenterAnt.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Coalstripe Carpenter Ant frames fit the snowy edge of the wreck flooring", () => {
  const { world } = getTestSystems();
  const [x, y] = art.seam;
  const at = y * world.widthTiles + x;
  assert.equal(
    regionIdAt(
      world,
      (x + 0.25) * world.tileSize,
      (y + 0.625) * world.tileSize,
    ),
    art.region,
  );
  assert.equal(world.tiles[at], TILE.snow);
  assert.equal(world.tiles[at - 1], TILE.floor);
  for (const rows of [art.rest, art.step]) {
    assert.equal(rows.length, 7);
    for (const row of rows) {
      assert.equal(row.length, 12);
      for (const color of row)
        assert.ok(color === "." || Object.hasOwn(art.palette, color));
    }
  }
  assert.notDeepEqual(art.rest, art.step);
});
