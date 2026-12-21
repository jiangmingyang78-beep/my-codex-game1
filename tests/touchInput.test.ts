import assert from "node:assert/strict";
import { test } from "node:test";
import { TouchInput } from "@/game/input/touchInput";

test("A released pointer does not clear a second held direction", () => {
  const touch = new TouchInput();
  touch.hold(1, [1, 0]);
  touch.hold(2, [0, -1]);
  assert.deepEqual(touch.poll(), { x: 1, y: -1, dash: false, attack: false });
  touch.release(1);
  assert.deepEqual(touch.poll(), { x: 0, y: -1, dash: false, attack: false });
});

test("Dash is consumed once, and clearing cancels all outstanding input", () => {
  const touch = new TouchInput();
  touch.queueDash();
  assert.equal(touch.poll().dash, true);
  assert.equal(touch.poll().dash, false);
  touch.queueDash();
  touch.hold(1, [1, 0]);
  touch.clear();
  assert.deepEqual(touch.poll(), { x: 0, y: 0, dash: false, attack: false });
});

test("Touch attacks keep repeating while held, but a fast tap is still queued once", () => {
  const touch = new TouchInput();
  touch.holdAttack(1);
  assert.equal(touch.poll().attack, true);
  assert.equal(touch.poll().attack, true);
  touch.release(1);
  assert.equal(touch.poll().attack, false);
  touch.holdAttack(2);
  touch.release(2);
  assert.equal(touch.poll().attack, true);
  assert.equal(touch.poll().attack, false);
});

test("Cancellation drops an unsampled attack and movement for that pointer", () => {
  const touch = new TouchInput();
  touch.hold(1, [1, 0]);
  touch.holdAttack(1);
  touch.cancel(1);
  touch.release(1);
  assert.deepEqual(touch.poll(), { x: 0, y: 0, dash: false, attack: false });
});

test("Lost capture after normal release preserves exactly one short tap", () => {
  const touch = new TouchInput();
  touch.holdAttack(1);
  touch.release(1);
  touch.cancel(1);
  assert.equal(touch.poll().attack, true);
  assert.equal(touch.poll().attack, false);
});

test("Cancelling one attack preserves another pointer's tap or hold", () => {
  const touch = new TouchInput();
  touch.holdAttack(1);
  touch.holdAttack(2);
  touch.cancel(1);
  touch.release(2);
  assert.equal(touch.poll().attack, true);
  touch.holdAttack(1);
  touch.holdAttack(2);
  touch.cancel(2);
  assert.equal(touch.poll().attack, true);
  assert.equal(touch.poll().attack, true);
  touch.release(1);
  assert.equal(touch.poll().attack, false);
});

test("Clearing unsampled attacks prevents a late release from firing", () => {
  const touch = new TouchInput();
  touch.holdAttack(1);
  touch.clear();
  touch.release(1);
  assert.equal(touch.poll().attack, false);
});
