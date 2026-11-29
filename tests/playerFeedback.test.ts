import assert from "node:assert/strict";
import { test } from "node:test";
import { allowCameraShake, normalizePlayerFeedback } from "@/core/playerFeedback";

test("Feedback settings clamp audio gain and recover defaults from malformed preferences", () => {
  assert.equal(normalizePlayerFeedback({volume: -1}).volume, 0);
  assert.equal(normalizePlayerFeedback({volume: 4}).volume, 1);
  assert.equal(normalizePlayerFeedback({volume: Number.NaN}).volume, 1);
  assert.deepEqual(normalizePlayerFeedback(null), {shake: true, heroFlashes: true, largeHud: false, volume: 1});
});

test("System reduced motion always takes priority over the camera shake setting", () => {
  assert.equal(allowCameraShake(normalizePlayerFeedback(null), true), false);
  assert.equal(allowCameraShake(normalizePlayerFeedback({shake: false}), false), false);
  assert.equal(allowCameraShake(normalizePlayerFeedback({shake: true}), false), true);
});
