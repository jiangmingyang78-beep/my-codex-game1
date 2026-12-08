import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureTawnybankLemming.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Tawnybank Lemming fits the bog's path edge and has three original poses", () => {
  const { world } = getTestSystems();
  const [tx, ty] = art.spot;
  const { tileSize, widthTiles, tiles } = world;
  const base = ty * widthTiles + tx;
  assert.equal(tiles[base], TILE.bog);
  assert.equal(tiles[base + widthTiles], TILE.path);
  const x = (tx + 0.5) * tileSize;
  const y = (ty + 0.75) * tileSize;
  assert.equal(regionIdAt(world, x, y), art.region);
  assert.equal(blockedAt(world, {}, x, y + 12, 5), false);
  assert.equal(new Set(art.frames.map((frame) => frame.join(""))).size, 3);
  for (const frame of art.frames) {
    assert.equal(frame.length, 9);
    for (const row of frame) {
      assert.equal(row.length, 17);
      assert.ok(
        [...row].every((p) => p === "." || Object.hasOwn(art.palette, p)),
      );
    }
  }
});
