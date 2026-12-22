import assert from "node:assert/strict";
import test from "node:test";
import {
  BATCH_CELLS,
  GroundBatch,
  GroundTuft,
} from "@/game/atmosphere/GroundTuft";

class Commands {
  commandBuffer: number[] = [];
  clears = 0;
  clear() {
    this.commandBuffer.length = 0;
    this.clears++;
  }
  fillStyle(c: number, a: number) {
    this.commandBuffer.push(1, c, a);
  }
  fillRect(x: number, y: number, w: number, h: number) {
    this.commandBuffer.push(2, x, y, w, h);
  }
  destroy() {}
}
const dry = () => false;
const cells = (start: number) =>
  Array.from(
    { length: BATCH_CELLS },
    (_, i) => new GroundTuft(start + i * 16, 29, 0),
  );

test("120 animated frames replace the Phaser command list, retain far batches and skip idle frames", () => {
  const near = new Commands();
  const far = new Commands();
  const a = new GroundBatch(near, cells(40));
  const b = new GroundBatch(far, cells(800));
  let reads = 0;
  const water = () => {
    reads++;
    return false;
  };
  let high = 0;
  for (let i = 0; i < 120; i++) {
    const tick = i % 3 === 0 ? i / 3 : undefined;
    const x = i < 60 ? 36 : 44;
    a.sync(tick, (i % 3) / 3, x, 29, false, water, dry);
    const before = reads;
    b.sync(tick, (i % 3) / 3, x, 29, false, water, dry);
    if (tick === undefined) assert.equal(reads, before);
    high = Math.max(high, near.commandBuffer.length, far.commandBuffer.length);
  }
  assert.equal(high, 1944);
  assert.equal(far.clears, 1);
  assert.ok(near.clears > 1 && near.clears < 40);
  assert.throws(
    () => a.bind([...cells(0), new GroundTuft(0, 0, 0)]),
    RangeError,
  );
  assert.throws(
    () => new GroundBatch(near, [...cells(0), new GroundTuft(0, 0, 0)]),
    RangeError,
  );
});

test("a one-pixel mask change clears only its batch and preserves cell order", () => {
  const ctx = new Commands();
  const batch = new GroundBatch(ctx, cells(40));
  batch.sync(0, 0, 0, 0, true, dry, dry);
  const original = ctx.commandBuffer.slice();
  const wet = (x: number, y: number) => x === 37 && y === 29;
  batch.sync(1, 0, 0, 0, true, wet, dry);
  assert.equal(ctx.commandBuffer.length, original.length - 5);
  assert.deepEqual(ctx.commandBuffer.slice(3), original.slice(8));
  batch.sync(2, 0, 0, 0, true, wet, dry);
  assert.equal(ctx.clears, 2);
  batch.sync(3, 0, 0, 0, true, dry, dry);
  assert.deepEqual(ctx.commandBuffer, original);
});

test("a cell returning after culling cannot replay a stale bend", () => {
  const brush = new Commands();
  const batch = new GroundBatch(brush, [new GroundTuft(100, 90, 1)]);
  batch.sync(1, 0, 96, 90, false, dry, dry);
  const rest = brush.commandBuffer.slice();
  batch.sync(2, 0, 96, 90, false, dry, dry);
  assert.notDeepEqual(brush.commandBuffer, rest);
  batch.sync(9, 0, 600, 90, false, dry, dry);
  assert.deepEqual(brush.commandBuffer, rest);
});
