import assert from "node:assert/strict";
import { ElementGrid, elementalRules } from "@/systems/world/elementGrid";
import { it } from "./fixtures/it";

const terrain = {
  fireproof: () => false,
  flammable: () => false,
  snowy: () => false,
};
const dry = { fireDecay: 1, spreadMult: 0, snowfall: 0 };
const snow = { ...dry, snowfall: 1 };

it("catch-up steps see newly activated tiles but keep old step membership stable", () => {
  const grid = new ElementGrid(16);
  const dt = elementalRules.stepSec;
  grid.freeze(-1, 0, terrain, []);
  grid.meltGround(1, 0, []);
  let ticks = 0;
  grid.advance(2 * dt, dry, terrain, [], () => {
    if (++ticks === 1) {
      grid.freeze(1, 0, terrain, []);
      grid.blastGround(-1, 0, true, []);
    }
  });
  assert.equal(ticks, 2);
  assert.equal(grid.at(1, 0)?.frostZone, elementalRules.frostSec - dt);
  assert.equal(grid.at(-1, 0)?.meltedSnow, 1);

  grid.advance(dt, snow, terrain, []);
  grid.meltGround(2, 0, []);
  grid.advance(dt, snow, terrain, []);
  assert.equal(grid.at(2, 0)?.meltedSnow, 1 - dt);
  grid.advance(2, snow, terrain, []);
  assert.equal(grid.at(2, 0), undefined);
  grid.meltGround(2, 0, []);
  grid.advance(dt, snow, terrain, []);
  assert.equal(grid.at(2, 0)?.meltedSnow, 1 - dt);
});

it("restore skips incomplete five-slot rows and respects the input limit", () => {
  const incomplete = [6, 7, 5, 0, 0];
  delete incomplete[3];
  const rows = Array(elementalRules.maxChangedTiles).fill(null);
  rows[0] = incomplete;
  rows[1] = [-2, 4, 0, 0.5, 0];
  rows.push([10, 11, 3, 0, 0]);
  const grid = ElementGrid.restore(rows, 16, 1);
  assert.deepEqual(grid.toJSON(), [[-2, 4, 0, 0.5, 0]]);
});
