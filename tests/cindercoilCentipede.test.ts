import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureCindercoilCentipede.json";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("The Cindercoil art occupies a free Outpost floor tile within reach of the second lamp", () => {
  const { world } = getTestSystems();
  const [x, y] = art.tile;
  const lamp = world.objects.get(art.lampId);
  assert.equal(lamp?.kind, "mirror_lamp");
  assert.equal(lamp.regionId, "blackened_outpost");
  assert.equal(world.tiles[y * world.widthTiles + x], TILE.floor);
  const px = (x + 0.5) * world.tileSize;
  const py = (y + 0.5) * world.tileSize;
  assert.equal(world.objectList.some((o) => o.x === px && o.y === py), false);
  assert.ok(Math.hypot(lamp.x - px, lamp.y - py) <= 3 * world.tileSize);
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  for (const frame of art.frames) {
    assert.equal(frame.length, 9);
    assert.ok(frame.every((row) => row.length === 19));
    assert.ok([...frame.join("")].every((pixel) => pixel === "." || Object.hasOwn(art.palette, pixel)));
  }
});
