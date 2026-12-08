import assert from "node:assert/strict";
import { test } from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureRimewireStonefly.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Rimewire's original folded-wing poses fit the one-tile patrol", () => {
  assert.equal(art.frames.length, 2);
  assert.notDeepEqual(art.frames[0], art.frames[1]);
  for (const frame of art.frames) {
    assert.equal(frame.length, 7);
    assert.ok(frame.every((row) => row.length === 11));
    assert.ok(
      frame
        .join("")
        .split("")
        .every((pixel) => pixel === "." || Object.hasOwn(art.palette, pixel)),
    );
  }
  assert.ok(11 + 4 < getTestSystems().world.tileSize);
});

test("Rimewire crawls on unoccupied snow beside the Frozen Brook ice shelf", () => {
  const [x, y] = art.bank;
  const base = getTestSystems();
  for (const seed of [undefined, 52, 53, 12345]) {
    const { world } = systemsForArena(base, seed);
    const tile = y * world.widthTiles + x;
    assert.equal(world.tiles[tile], TILE.snow);
    assert.equal(world.tiles[tile - 1], TILE.ice);
    const w = world.tileSize;
    assert.equal(regionIdAt(world, (x + 0.5) * w, (y + 0.5) * w), art.region);
    assert.ok(
      !world.objectList.some(
        (o) => Math.floor(o.x / w) === x && Math.floor(o.y / w) === y,
      ),
    );
  }
});
