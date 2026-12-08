import assert from "node:assert/strict";
import { test } from "node:test";
import art from "@/data/adventureSlatehornChamois.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Chamois silhouettes share hooves and use only original palette indices", () => {
  assert.equal(art.frames.length, 2);
  for (const frame of art.frames) {
    assert.equal(frame.length, 14);
    assert.ok(
      frame.every(
        (row) =>
          row.length === 19 &&
          [...row].every(
            (pixel) => pixel === "." || Object.hasOwn(art.palette, pixel),
          ),
      ),
    );
    assert.equal(frame[13], "...DD......DD......");
  }
  assert.notDeepEqual(art.frames[0], art.frames[1]);
});

test("The Frost Ridge shelf is snow beside a rock face, off the path", () => {
  const { world } = getTestSystems();
  const [tx, ty] = art.shelf;
  const i = ty * world.widthTiles + tx;
  assert.equal(world.tiles[i], TILE.snow);
  assert.equal(world.tiles[i - world.widthTiles], TILE.wall);
  assert.equal(world.tiles[i + 2 * world.widthTiles], TILE.path);
  assert.equal(
    regionIdAt(world, (tx + 0.5) * world.tileSize, (ty + 0.875) * world.tileSize),
    art.region,
  );
  assert.ok(
    ![...world.objects.values()].some(
      (object) =>
        Math.floor(object.x / world.tileSize) === tx &&
        Math.floor(object.y / world.tileSize) === ty,
    ),
  );
});
