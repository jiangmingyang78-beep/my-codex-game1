import assert from "node:assert/strict";
import test from "node:test";
import { pickupArcAt, springDisplacement } from "@/game/feedback/springTween";

test("spring starts at full displacement, overshoots, and settles exactly", () => {
  assert.equal(springDisplacement(-0.1), 1);
  assert.equal(springDisplacement(0), 1);
  assert.ok(springDisplacement(1 / 3) < 0);
  assert.ok(springDisplacement(2 / 3) > 0);
  assert.ok(
    Math.abs(springDisplacement(2 / 3)) < Math.abs(springDisplacement(1 / 3)),
  );
  assert.equal(springDisplacement(1), 0);
  assert.equal(springDisplacement(1.2), 0);
});

test("pickup hops 18 pixels above the baseline and joins the pull continuously", () => {
  const from = { x: 10, y: 20 };
  const to = { x: 110, y: 20 };
  assert.deepEqual(pickupArcAt(from, to, 0), from);
  assert.deepEqual(pickupArcAt(from, to, 0.2), { x: 17, y: 2 });
  assert.deepEqual(pickupArcAt(from, to, 0.4), { x: 24, y: 20 });
  const beforeLanding = pickupArcAt(from, to, 0.4 - 1e-6);
  assert.ok(Math.hypot(beforeLanding.x - 24, beforeLanding.y - 20) < 0.001);
});

test("pickup accelerates toward its destination and lands exactly", () => {
  const from = { x: 16, y: 24 };
  const to = { x: 96, y: -32 };
  const start = pickupArcAt(from, to, 0.4);
  const midway = pickupArcAt(from, to, 0.7);
  assert.ok(Math.abs(midway.x - (start.x * 0.75 + to.x * 0.25)) < 1e-9);
  assert.ok(Math.abs(midway.y - (start.y * 0.75 + to.y * 0.25)) < 1e-9);
  assert.deepEqual(pickupArcAt(from, to, 1), to);
  assert.deepEqual(pickupArcAt(from, to, 1.1), to);
  assert.deepEqual(pickupArcAt(from, from, 0.4), from);
});
