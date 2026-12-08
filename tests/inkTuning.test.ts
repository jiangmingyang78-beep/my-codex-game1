import assert from "node:assert/strict";
import test from "node:test";
import { INK_WORLD_FRAG_SHADER } from "@/features/ink/view/lighting/inkImpactStage";
import {
  DEFAULT_INK_TUNING,
  inkTuning,
  patchInkTuning,
  resetInkTuning,
} from "@/features/ink/view/lighting/inkTuning";

test("inkTuning clamps runtime overrides cleanly and resets to defaults", () => {
  resetInkTuning();
  assert.deepEqual({ ...inkTuning }, DEFAULT_INK_TUNING);

  patchInkTuning({
    impactFlashMs: 400,
    edgeWidth: 0.05,
    paperWorldScale: 2.2,
    kasureThreshold: Number.NaN,
    vermilionStrength: 1.4,
  });
  assert.equal(inkTuning.impactFlashMs, 160);
  assert.equal(inkTuning.edgeWidth, 0.25);
  assert.equal(inkTuning.paperWorldScale, 2.2);
  assert.equal(inkTuning.kasureThreshold, DEFAULT_INK_TUNING.kasureThreshold);
  assert.equal(inkTuning.vermilionStrength, 1.4);

  resetInkTuning();
  assert.deepEqual({ ...inkTuning }, DEFAULT_INK_TUNING);
});

test("INK_WORLD_FRAG_SHADER assembles split common, paper, impact, fluid, and radiance chunks", () => {
  for (const symbol of [
    "uInkTune",
    "worldPaperPx",
    "samplePaperLut",
    "applyInkStage",
    "computeEclipseLens",
    "applyThreeBeatImpact",
    "applyInkFluid",
    "applyInkRadiance",
  ]) {
    assert.ok(INK_WORLD_FRAG_SHADER.includes(symbol), `missing ${symbol}`);
  }
});
