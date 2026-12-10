import assert from "node:assert/strict";
import test from "node:test";
import { SpatialHash, distance2D } from "@/core/spatialHash";
import fc from "fast-check";

test("pooled spatial queries match an ordered brute-force scan across cells and clears", () => {
  const hash = new SpatialHash(4, 2);
  const reusable = new Int32Array(128);
  const objects: number[] = [];
  const point = fc.tuple(fc.integer({ min: -400, max: 400 }), fc.integer({ min: -400, max: 400 }));
  fc.assert(fc.property(fc.array(point, { maxLength: 128 }), point, fc.nat(640),
    (points, [x, y], radius) => {
      hash.clear();
      for (const [px, py] of points) hash.add(px / 4, py / 4);
      const expected: number[] = [];
      for (const [i, [px, py]] of points.entries())
        if ((px / 4 - x / 4) ** 2 + (py / 4 - y / 4) ** 2 <= (radius / 4) ** 2)
          expected.push(i);
      objects.length = 0;
      hash.queryRadius(x / 4, y / 4, radius / 4, objects);
      assert.deepEqual(objects, expected);
      const count = hash.queryRadius(x / 4, y / 4, radius / 4, reusable);
      assert.deepEqual(reusable.slice(0, count), Int32Array.from(expected));
    },
  ), { seed: 0x583304, numRuns: 1000 });
});

test("the two-component norm preserves old travel distances and extreme cases", () => {
  const delta = fc.double({ noNaN: true });
  fc.assert(fc.property(delta, delta, (x, y) =>
    assert.equal(distance2D(x, y), Math.hypot(x, y)),
  ), { seed: 0x583305, numRuns: 1000 });
  assert.equal(distance2D(Number.NaN, Number.POSITIVE_INFINITY), Infinity);
  assert.equal(distance2D(-0, -0), 0);
});

test("packed cell aliases retain exact coordinates after a bucket rebuild", () => {
  const hash = new SpatialHash(4, 2);
  const out: number[] = [];
  const distant = 2 ** 20 - 1.5;
  hash.add(-1.5, 0);
  hash.add(distant, 0);
  hash.queryRadius(distant, 0, 0, out);
  assert.deepEqual(out, [1]);
  assert.equal(hash.add(distant, 0), 2);
  out.length = 0;
  hash.queryRadius(distant, 0, 0, out);
  assert.deepEqual(out, [1, 2]);
});
