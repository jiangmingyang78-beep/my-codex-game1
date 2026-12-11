import assert from "node:assert/strict";
import { it } from "node:test";
import {
  TERRAIN_TILE_SIZE,
  isTerrainMaskPixel,
} from "@/game/textures/terrainTileArt";
import {
  DUAL_MASK_COUNT,
  getAffectedDualCells,
  getDualMask,
  getLayeredDualMasks,
} from "@/systems/world/dualGrid";

it("packs all sixteen states in NW, NE, SW, SE order", () => {
  const bounds = { widthTiles: 2, heightTiles: 2 };
  for (let expected = 0; expected < DUAL_MASK_COUNT; expected++) {
    const corners = expected.toString(2).padStart(4, "0");
    const mask = getDualMask(1, 1, bounds, (x, y) => corners[y * 2 + x] === "1");
    assert.equal(mask, expected);
  }
});

it("skips out-of-bounds corners at every world edge", () => {
  const bounds = { widthTiles: 1, heightTiles: 1 };
  const visited: number[][] = [];
  const occupied = (x: number, y: number) => {
    visited.push([x, y]);
    return true;
  };
  assert.equal(getDualMask(0, 0, bounds, occupied), 1);
  assert.equal(getDualMask(1, 0, bounds, occupied), 2);
  assert.equal(getDualMask(0, 1, bounds, occupied), 4);
  assert.equal(getDualMask(1, 1, bounds, occupied), 8);
  assert.equal(getDualMask(-1, 0, bounds, occupied), 0);
  assert.equal(getDualMask(2, 1, bounds, occupied), 0);
  assert.equal(getDualMask(0, 2, bounds, occupied), 0);
  assert.deepEqual(visited, [[0, 0], [0, 0], [0, 0], [0, 0]]);
});

it("invalidates exactly the four render cells that sample a changed logical tile", () => {
  const bounds = { widthTiles: 5, heightTiles: 4 };
  const cells = getAffectedDualCells(3, 2);
  assert.deepEqual(cells, [
    { x: 3, y: 2 },
    { x: 4, y: 2 },
    { x: 3, y: 3 },
    { x: 4, y: 3 },
  ]);
  assert.deepEqual(
    cells.map(({ x, y }) =>
      getDualMask(x, y, bounds, (gx, gy) => gx === 3 && gy === 2),
    ),
    [1, 2, 4, 8],
  );
  assert.deepEqual(getAffectedDualCells(-1, -2), [
    { x: -1, y: -2 },
    { x: 0, y: -2 },
    { x: -1, y: -1 },
    { x: 0, y: -1 },
  ]);
});

it("bakes full and empty extremes and keeps matching mask sides pixel-aligned", () => {
  const last = TERRAIN_TILE_SIZE - 1;
  for (let mask = 0; mask < DUAL_MASK_COUNT; mask++) {
    let coverage = 0;
    for (let y = 0; y <= last; y++) {
      for (let x = 0; x <= last; x++) {
        coverage += Number(isTerrainMaskPixel(mask, x, y));
      }
    }
    if (mask === 0) assert.equal(coverage, 0);
    else if (mask === 15) assert.equal(coverage, TERRAIN_TILE_SIZE ** 2);
    else assert.ok(coverage > 0 && coverage < TERRAIN_TILE_SIZE ** 2);
    for (let neighbor = 0; neighbor < DUAL_MASK_COUNT; neighbor++) {
      for (let offset = 0; offset <= last; offset++) {
        if ((mask & 5) === ((neighbor & 10) >> 1)) {
          assert.equal(
            isTerrainMaskPixel(mask, last, offset),
            isTerrainMaskPixel(neighbor, 0, offset),
          );
        }
        if ((mask & 3) === ((neighbor & 12) >> 2)) {
          assert.equal(
            isTerrainMaskPixel(mask, offset, last),
            isTerrainMaskPixel(neighbor, offset, 0),
          );
        }
      }
    }
  }
});

it("samples all three overlay masks from one shared corner read in every terrain pattern", () => {
  const bounds = { widthTiles: 2, heightTiles: 2 };
  for (let pattern = 0; pattern < 4 ** 4; pattern++) {
    const level = (x: number, y: number) =>
      ((pattern >> (2 * (y * 2 + x))) & 3) as 0 | 1 | 2 | 3;
    for (let vy = 0; vy <= 2; vy++) {
      for (let vx = 0; vx <= 2; vx++) {
        let reads = 0;
        const shared = getLayeredDualMasks(vx, vy, bounds, (x, y) => {
          reads++;
          return level(x, y);
        });
        assert.equal(reads, (vx === 1 ? 2 : 1) * (vy === 1 ? 2 : 1));
        for (let i = 0; i < 3; i++) {
          const old = getDualMask(vx, vy, bounds, (x, y) => level(x, y) > i);
          assert.equal((shared >> (4 * i)) & 15, old);
        }
      }
    }
  }
});
