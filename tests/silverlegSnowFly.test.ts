import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureSilverlegSnowFly.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("The Silverleg Snow Fly palette and two wingless walking poses are valid", () => {
  const colors = new Set([".", ...Object.keys(art.palette)]);
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  for (const rows of art.frames) {
    assert.equal(rows.length, 7);
    assert.ok(rows.every((row) => row.length === 11));
    assert.ok(
      rows
        .join("")
        .split("")
        .every((cell) => colors.has(cell)),
    );
  }
});

test("The Frozen Brook snow fly occupies an empty snow patch beside a tree and path", () => {
  const { world } = getTestSystems();
  const [x, y] = art.tile;
  const tile = (tx: number, ty: number) =>
    world.tiles[ty * world.widthTiles + tx];
  assert.equal(tile(x, y), TILE.snow);
  assert.equal(tile(x - 1, y), TILE.tree);
  assert.equal(tile(x, y + 1), TILE.path);
  assert.equal(tile(x + 1, y + 1), TILE.path);
  const px = (x + 0.5) * world.tileSize;
  const py = (y + 0.5) * world.tileSize;
  assert.equal(regionIdAt(world, px, py), art.region);
  assert.ok(
    world.objectList.every(
      (object) => Math.hypot(object.x - px, object.y - py) > world.tileSize,
    ),
  );
});
