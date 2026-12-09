import assert from "node:assert/strict";
import test from "node:test";
import { ATTR } from "@/core/features/attributes";
import { simFeatures } from "@/core/features/featureRegistry";
import { getInkState, sampleInkPolarity } from "@/features/ink/sim/inkPolarity";
import { tickInkWorld, toggleInkSeal } from "@/features/ink/sim/inkWorldSim";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("Stage IV seal boundary suppresses polarity effects but not base drain", () => {
  const sys = getTestSystems();
  const state = createTestRun({ hero: { x: 440, y: 408 } });
  const ink = getInkState(state);
  ink.stage = 4;
  toggleInkSeal(state, sys, []);
  for (const [x, polarity, speed, drain] of [
    [504, "PAPER_WHITE", 1, 0.08],
    [504, "INK_BLACK", 1, 0.08],
    [520, "PAPER_WHITE", 1.24, 0.54],
    [520, "INK_BLACK", 0.68, 0.32],
  ] as const) {
    state.hero.x = x;
    ink.inverted =
      sampleInkPolarity(state, sys, x / 16 - 0.5, 25, undefined, false)
        .polarity !== polarity;
    ink.hpDrainAccum = 0;
    tickInkWorld(state, sys, 1, [], () => false);
    assert.equal(ink.heroPolarity, polarity);
    assert.equal(simFeatures.modify(state, ATTR.move, 1, sys, Math.floor(x / 16), 25), speed);
    assert.ok(Math.abs(ink.hpDrainAccum - drain) < 1e-10);
  }
});
