import assert from "node:assert/strict";
import test from "node:test";
import { InkBeatState } from "@/features/ink/view/fx/inkBeatState";
import { brushWidthAt } from "@/features/ink/view/fx/inkBrushStroke";
import {
  modalPartials,
  stringDelaySamples,
} from "@/features/ink/view/fx/inkPhysicalSynth";

test("fractional string delay keeps the pluck in tune through low-pass feedback", () => {
  for (const rate of [24_000, 44_100, 48_000]) {
    for (const hz of [96, 154, 392, 490, 523.25]) {
      const a = 0.46;
      const delay = stringDelaySamples(rate, hz, a);
      const angle = (2 * Math.PI * hz) / rate;
      const target = 2 * Math.PI - delay * angle;
      const real = 1 - a * Math.cos(angle);
      const imaginary = a * Math.sin(angle);
      assert.ok(Math.abs(imaginary * Math.cos(target) - real * Math.sin(target)) < 1e-12);
      assert.ok(delay > rate / hz - 1 && delay < rate / hz);
      assert.equal(stringDelaySamples(rate, hz, 0), rate / hz);
    }
    assert.ok(stringDelaySamples(rate, 96, 0.66) > stringDelaySamples(rate, 490, 0.66) * 5);
  }
});

test("bronze mode frequencies scale with their root and have inharmonic high-Q tails", () => {
  const modes = modalPartials(100);
  assert.deepEqual(modes.map(({ hz }) => Number(hz.toFixed(1))), [100, 141.4, 219, 291, 407, 543, 716]);
  assert.ok(modes.every(({ q, gain }) => q >= 200 && gain > 0));
  const scaled = modalPartials(125);
  for (let i = 0; i < modes.length; i++) {
    assert.ok(Math.abs(scaled[i].hz - modes[i].hz * 1.25) < 1e-10);
    assert.equal(scaled[i].q, modes[i].q);
  }
});

test("brush pressure loads the first 15% and dries through the final 25%", () => {
  assert.ok(brushWidthAt(0.075) > brushWidthAt(0));
  assert.ok(brushWidthAt(0.15) > brushWidthAt(0.5));
  assert.ok(brushWidthAt(0.75) > brushWidthAt(0.9));
  assert.ok(brushWidthAt(1) < brushWidthAt(0.75) / 10);
  for (const boundary of [0.15, 0.75]) {
    assert.ok(Math.abs(brushWidthAt(boundary - 1e-6) - brushWidthAt(boundary + 1e-6)) < 1e-4);
  }
  for (let i = 1; i <= 100; i++) assert.ok(brushWidthAt(i / 100) > 0);
});

test("a decree stays in its silent prelude until the scheduled strike", () => {
  const beats = new InkBeatState();
  beats.prepareDecree(10, 24);
  beats.advance(0.14, false);
  assert.equal(beats.isActive, true);
  assert.equal(beats.beatId, 0);
  assert.equal(beats.beatStrength, 0);
  assert.ok(beats.waveRadius < 0.01);
  beats.triggerDecree(10, 24, 48);
  assert.equal(beats.beatId, 1);
  beats.advance(0.04, false);
  assert.equal(beats.beatId, 2);
});
