import assert from "node:assert/strict";
import test from "node:test";
import {
  harvestFrequency,
  runningAudioContext,
  unlockAudioContext,
} from "@/game/audio/zzfx";

test("harvest pitch follows the C major pentatonic scale across octaves", () => {
  const semitones = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  for (const [index, semitone] of semitones.entries()) {
    const actual = harvestFrequency(index);
    const expected = 440 * 2 ** ((72 + semitone - 69) / 12);
    assert.ok(Math.abs(actual - expected) < 0.001);
  }
});

test("harvest pitch truncates and keeps the clip cache within two octaves", () => {
  assert.equal(harvestFrequency(2.9), harvestFrequency(2));
  assert.equal(harvestFrequency(300), harvestFrequency(10));
  for (const value of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(harvestFrequency(value), harvestFrequency(0));
  }
});

test("audio unlock is silent in Node without a browser audio context", () => {
  unlockAudioContext();
  assert.equal(runningAudioContext(), undefined);
});
