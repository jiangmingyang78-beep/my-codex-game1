import assert from "node:assert/strict";
import test from "node:test";
import terrainData from "@/data/survivalTerrain.json";
import {
  FRINGE_DEPTH,
  blueAt,
  fringeAt,
  groundCell,
  groundShades,
  waterCell,
  waterIndices,
} from "@/survival/terrainPatterns.js";

const { waterPattern, groundPattern } = terrainData;

// Wave value at block pixel (X, Y) before dithering, read back through tile cells.
const waterAt = (X, Y, frame) => {
  const cell = waterCell(Math.floor(X / 16), Math.floor(Y / 16));
  return waterIndices(cell, frame)[(((Y % 16) + 16) % 16) * 16 + (((X % 16) + 16) % 16)];
};

test("blue noise thresholds cover (0, 1) once per 16x16 tile", () => {
  const values = new Set();
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) values.add(blueAt(x, y));
  assert.equal(values.size, 256);
  assert.ok(Math.min(...values) > 0 && Math.max(...values) < 1);
  assert.equal(blueAt(-1, -1), blueAt(15, 15));
});

test("macro cells repeat by block and handle negative tiles", () => {
  const water = waterPattern.periodTiles;
  const ground = groundPattern.periodTiles;
  assert.equal(waterCell(3, 5), waterCell(3 + water, 5 - water));
  assert.equal(groundCell(-1, -1), groundCell(ground - 1, ground - 1));
  assert.equal(new Set([...Array(ground * ground)].map((_, i) =>
    groundCell(i % ground, Math.floor(i / ground)))).size, ground * ground);
});

test("water indices stay on the ramp, loop over four frames and differ between cells", () => {
  const first = waterIndices(0, 0);
  assert.ok(first.every((index) => index >= 0 && index <= 5));
  assert.deepEqual(waterIndices(0, 4), first);
  assert.notDeepEqual(waterIndices(1, 0), first);
  assert.ok(first.some((index) => index === 5), "crest glints are present");
});

test("water and ground tile seamlessly across a whole block", () => {
  const period = waterPattern.periodTiles * 16;
  for (let y = 0; y < 16; y++) {
    assert.equal(waterAt(period, y, 1), waterAt(0, y, 1));
    assert.equal(waterAt(y, -1, 2), waterAt(y, period - 1, 2));
  }
  const tiles = groundPattern.periodTiles;
  assert.deepEqual(groundShades(groundCell(tiles, 0), 7), groundShades(0, 7));
});

test("ground shades use all five tones and stay continuous across a tile border", () => {
  const seen = new Set();
  let borderMatches = 0;
  for (let cell = 0; cell < groundPattern.periodTiles ** 2; cell++) {
    const shades = groundShades(cell, 2431);
    for (const shade of shades) seen.add(shade);
    const right = groundShades(groundCell((cell % groundPattern.periodTiles) + 1, 0), 2431);
    if (cell < groundPattern.periodTiles)
      for (let y = 0; y < 16; y++)
        if ((shades[y * 16 + 15] === 0) === (right[y * 16] === 0)) borderMatches++;
  }
  assert.deepEqual([...seen].sort(), [0, 1, 2, 3, 4]);
  // Matching base vs patch on both sides of most border rows means no visible tile seam.
  assert.ok(borderMatches / (groundPattern.periodTiles * 16) > 0.8);
});

test("edge fringe thins from the tile side inward", () => {
  const coverage = [...Array(FRINGE_DEPTH)].map((_, depth) => {
    let on = 0;
    for (let a = 0; a < 16; a++) if (fringeAt(a, depth, depth)) on++;
    return on;
  });
  for (let d = 1; d < coverage.length; d++)
    assert.ok(coverage[d] <= coverage[d - 1], `depth ${d}: ${coverage}`);
  assert.ok(coverage[0] >= 5 && coverage.at(-1) <= 3, String(coverage));
  assert.equal(fringeAt(0, 0, FRINGE_DEPTH), false);
});
