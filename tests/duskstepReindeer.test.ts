import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureDuskstepReindeer.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Original Duskstep Reindeer paw frames preserve their palette and rear hoof anchors", () => {
  const symbols = new Set([".", ...Object.keys(art.palette)]);
  for (const rows of art.frames) {
    assert.equal(rows.length, 19);
    assert.ok(rows.every((row) => row.length === 24));
    assert.ok([...rows.join("")].every((pixel) => symbols.has(pixel)));
    assert.equal(rows.at(-1)?.slice(0, 13), ".....DD....D.");
  }
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  assert.deepEqual(art.frames[0].slice(0, 14), art.frames[1].slice(0, 14));
});

test("The Old Mill reindeer shelter uses two vacant snow tiles beside a pine", () => {
  const { world } = getTestSystems();
  const [x, y] = art.tile;
  const at = (tx: number, ty: number) =>
    world.tiles[ty * world.widthTiles + tx];
  assert.equal(at(x, y), TILE.snow);
  assert.equal(at(x + 1, y), TILE.snow);
  assert.equal(at(x - 1, y), TILE.tree);
  assert.equal(at(48, 24), TILE.path);
  assert.equal(regionIdAt(world, (x + 1) * 16, (y + 0.5) * 16), art.region);
  assert.ok(
    world.objectList.every(
      (object) =>
        Math.hypot(object.x - (x + 1) * 16, object.y - (y + 0.5) * 16) > 32,
    ),
  );
});
