import assert from "node:assert/strict";
import { test } from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureEmberwingWallcreeper.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("the wallcreeper flashes red across original 15 by 11 pixel poses", () => {
  assert.equal(art.frames.length, 2);
  for (const frame of art.frames) {
    assert.equal(frame.length, 11);
    for (const row of frame) {
      assert.equal(row.length, 15);
      assert.ok(
        [...row].every(
          (pixel) => pixel === "." || Object.hasOwn(art.palette, pixel),
        ),
      );
    }
  }
  const red = (frame: string[]) => frame.join("").match(/[RP]/g)?.length ?? 0;
  assert.ok(red(art.frames[1]) > 4 * red(art.frames[0]));
});

test("the Old Mill exterior wall is visible from its unblocked snowbank in each map variant", () => {
  const base = getTestSystems();
  const [tx, ty] = art.wall;
  for (const seed of [undefined, 52, 53, 12345]) {
    const { world } = systemsForArena(base, seed);
    const i = ty * world.widthTiles + tx;
    const x = (tx + 0.5) * world.tileSize;
    const y = (ty + 0.875) * world.tileSize;
    assert.equal(world.tiles[i], TILE.wall);
    assert.equal(world.tiles[i + world.widthTiles], TILE.snow);
    assert.equal(regionIdAt(world, x, y), art.region);
    assert.equal(blockedAt(world, {}, x, y + 34, 5), false);
    assert.ok(
      !world.objectList.some(
        (object) => Math.abs(object.x - x) < 38 && Math.abs(object.y - y) < 28,
      ),
    );
  }
});
