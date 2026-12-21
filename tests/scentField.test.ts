import assert from "node:assert/strict";
import { test } from "node:test";
import { createScentField } from "@/features/forestEdge/sim/scentField";

const kinds = ["deer", "human", "wolf"] as const;

test("species and sessions have independent intensity and log1p visit counts", () => {
  const field = createScentField({ width: 1, height: 1, diffuseEvery: 1, retention: 1 });
  for (const [i, kind] of kinds.entries()) {
    assert.equal(field.footprintHeat(kind, 0, 0), 0);
    for (let n = 0; n <= i; n++) field.deposit(kind, 0, 0, 2);
  }
  for (let tick = 1; tick <= 5; tick++) field.step(tick);
  for (const [i, kind] of kinds.entries()) {
    assert.equal(field.intensity(kind, 0, 0), 2 * (i + 1));
    assert.equal(field.footprintHeat(kind, 0, 0), Math.log1p(i + 1));
  }
  assert.equal(createScentField().intensity("wolf", 0, 0), 0);
});

test("invalid cells cannot alias the adjacent row or poison the field", () => {
  const field = createScentField({ width: 3, height: 2 });
  for (const [x, y] of [[-1, 1], [3, 0], [0, -1], [1, 2], [0, 0.5], [NaN, 0]]) {
    field.deposit("wolf", x, y, 1);
    assert.equal(field.intensity("wolf", x, y), 0);
    assert.equal(field.footprintHeat("wolf", x, y), 0);
  }
  for (const amount of [0, -1, NaN, Infinity, Number.MAX_VALUE]) field.deposit("wolf", 1, 1, amount);
  assert.deepEqual(field.territoryMask(0.1), Array(6).fill(false));
  assert.equal(field.footprintHeat("wolf", 1, 1), 0);
  assert.throws(() => createScentField({ diffuseEvery: 0 }), RangeError);
  assert.throws(() => createScentField({ retention: NaN }), RangeError);
});

test("one decay per tick, then a single 3×3 spread without moving footprints", () => {
  const field = createScentField({ width: 5, height: 5, retention: 0.5, diffuseEvery: 3 });
  field.deposit("human", 2, 2, 72);
  for (const tick of [1, 2]) {
    field.step(tick);
    assert.equal(field.intensity("human", 2, 2), 72 / 2 ** tick);
    assert.equal(field.intensity("human", 1, 1), 0);
  }
  field.step(3);
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 5; x++) {
      const inside = x >= 1 && x <= 3 && y >= 1 && y <= 3;
      assert.equal(field.intensity("human", x, y), inside ? 1 : 0);
      assert.equal(field.footprintHeat("human", x, y), x === 2 && y === 2 ? Math.log1p(1) : 0);
    }
  }
});

test("corner diffusion conserves mass without wrapping across rows or edges", () => {
  const field = createScentField({ width: 4, height: 3, retention: 1, diffuseEvery: 1 });
  field.deposit("deer", 0, 0, 9);
  const grid = () => Array.from({ length: 12 }, (_, i) => field.intensity("deer", i % 4, Math.floor(i / 4)));
  field.step(1);
  assert.deepEqual(grid(), [4, 2, 0, 0, 2, 1, 0, 0, 0, 0, 0, 0]);
  for (let tick = 2; tick <= 20; tick++) {
    field.step(tick);
    assert.ok(Math.abs(grid().reduce((sum, value) => sum + value, 0) - 9) < 1e-5);
    assert.equal(field.territoryMask(0.01).some(Boolean), false);
  }
});

test("territory snapshots include equality and only sample wolf scent in row order", () => {
  const field = createScentField({ width: 2, height: 2, retention: 0.5 });
  field.deposit("deer", 0, 0, 10);
  field.deposit("human", 1, 0, 10);
  field.deposit("wolf", 0, 1, 2);
  field.deposit("wolf", 1, 1, 3);
  const mask = field.territoryMask(2);
  field.step(1);
  assert.deepEqual(mask, [false, false, true, true]);
  assert.deepEqual(field.territoryMask(2), [false, false, false, false]);
});

test("report median single-step time for three dense 128×128 layers", () => {
  const field = createScentField({ diffuseEvery: 2 });
  assert.equal(field.width, 128);
  assert.equal(field.height, 128);
  for (const kind of kinds) {
    for (let y = 0; y < field.height; y++) {
      for (let x = 0; x < field.width; x++) field.deposit(kind, x, y, 1 + (x + y) % 7);
    }
  }
  const decay: number[] = [];
  const diffusion: number[] = [];
  for (let tick = 1; tick <= 242; tick++) {
    const start = performance.now();
    field.step(tick);
    const elapsed = performance.now() - start;
    if (tick > 40) (tick % 2 ? decay : diffusion).push(elapsed);
  }
  const median = (samples: number[]) => samples.sort((a, b) => a - b)[50].toFixed(3);
  console.log(`128×128 median: decay ${median(decay)} ms, decay + diffusion ${median(diffusion)} ms`);
});
