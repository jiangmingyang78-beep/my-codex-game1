import assert from "node:assert/strict";
import { hashString } from "@/core/rng";
import { flankSide, smoothSteering } from "@/systems/combat/tacticalMovement";
import { it } from "./fixtures/it";

it("flank parity is deterministic for digits, messages and Unicode enemy IDs", () => {
  assert.equal(flankSide("enemy_28"), -1);
  assert.equal(flankSide("enemy_29"), 1);
  for (const id of ["", "enemy1\n", "fox٣", "wolf🐺"]) {
    assert.equal(flankSide(id), hashString(id) % 2 === 0 ? -1 : 1);
  }
});
it("steering smoothing can write over its prior-velocity buffer", () => {
  const velocity = { x: 2, y: -6 };
  const desired = { x: -4, y: 8 };
  const result = smoothSteering(velocity, desired, 1 / 60);
  assert.equal(smoothSteering(velocity, desired, 1 / 60, velocity), velocity);
  assert.deepEqual(velocity, result);
});
