import assert from "node:assert/strict";
import { ElementGrid } from "@/systems/world/elementGrid";
import { LightGrid } from "@/systems/world/lightGrid";
import { WorldContext } from "@/systems/world/worldContext";
import { it } from "./fixtures/it";

it("sight reuses exact centers but never a mask from an older wall layout", () => {
  let reads = 0;
  let closed = true;
  const world = new WorldContext({
    tileSize: 16,
    light: new LightGrid(16),
    elements: new ElementGrid(16),
    tuning: { brightCost: 3, fireCost: 1, hearingTiles: 0 },
    solid: () => false,
    opaque: (x, y) => {
      reads++;
      return closed && x === 1 && y === 0;
    },
    terrain: {
      fireproof: () => false,
      flammable: () => true,
      snowy: () => false,
    },
  });
  const tile = (x: number) => ({ x: x * 16 + 8, y: 8 });
  world.prepare(tile(0), 0);
  assert.equal(world.visible(2, 0), false);
  for (const x of [-64, 64, 128]) {
    assert.equal(world.senses(tile(x), tile(x + 2)), true);
  }
  const before = reads;
  world.prepare(tile(64), 0);
  assert.equal(world.visible(66, 0), true);
  assert.equal(world.senses(tile(0), tile(2)), false);
  assert.equal(reads, before);
  closed = false;
  world.prepare(tile(0), 1);
  assert.equal(world.visible(2, 0), true);
  assert.ok(reads > before);
  closed = true;
  world.prepare(tile(0), 2);
  for (let i = 1; i <= 8; i++) {
    const x = i * 64;
    assert.equal(world.senses(tile(x), tile(x + 2)), true);
  }
  assert.equal(world.visible(2, 0), false);
});
