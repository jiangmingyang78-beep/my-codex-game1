import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureFrostbristleBoar.json";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Frostbristle Boar has two aligned poses with one planted silhouette", () => {
  assert.equal(art.frames.length, 2);
  for (const frame of art.frames) {
    assert.equal(frame.length, 12);
    for (const row of frame) {
      assert.equal(row.length, 20);
      for (const glyph of row)
        assert.ok(glyph === "." || Object.hasOwn(art.palette, glyph));
    }
  }
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  assert.equal(art.frames[0][11].slice(0, 14), art.frames[1][11].slice(0, 14));
});

test("The boar uses an open snow bank above the real bog path", () => {
  const { world } = getTestSystems();
  const [x, y] = art.bank;
  const region = world.regions.find(({ id }) => id === art.region);
  assert.ok(
    region &&
      x >= region.x0 &&
      x <= region.x1 &&
      y >= region.y0 &&
      y <= region.y1,
  );
  assert.equal(world.tiles[y * world.widthTiles + x], TILE.snow);
  assert.equal(world.tiles[(y + 4) * world.widthTiles + x], TILE.path);
  assert.ok(
    !world.objectList.some(
      (o) =>
        Math.floor(o.x / world.tileSize) === x &&
        Math.floor(o.y / world.tileSize) === y,
    ),
  );
});
