import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureSpecklefinBurbot.json";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("the original Specklefin Burbot drawings fit a lane wholly covered by ice", () => {
  const { world } = getTestSystems();
  const [x, y] = art.lane;
  for (const dx of [-1, 0, 1])
    assert.equal(world.tiles[y * world.widthTiles + x + dx], TILE.ice);
  assert.equal(art.frames.length, 2);
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  for (const frame of art.frames) {
    assert.equal(frame.length, 9);
    assert.ok(frame.at(-1)?.includes("p"), "the chin barbel must remain");
    for (const row of frame) {
      assert.equal(row.length, 19);
      assert.ok(
        [...row].every((px) => px === "." || Object.hasOwn(art.palette, px)),
      );
    }
  }
});
