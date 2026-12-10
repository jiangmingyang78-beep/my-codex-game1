import assert from "node:assert/strict";
import test from "node:test";
import { InkBeatState } from "@/features/ink/view/fx/inkBeatState";
import { INK_WORLD_FRAG_SHADER } from "@/features/ink/view/lighting/inkImpactStage";

test("InkBeatState sequences Beat 1 (0-33ms), Beat 2 (33-66ms), Beat 3 (66-366ms) to Idle", () => {
  const b = new InkBeatState();
  assert.equal(b.beatId, 0);
  assert.equal(b.waveRadius, 2);

  b.triggerDecree(100, 200, 48);
  assert.equal(b.beatId, 1);
  assert.equal(b.beatStrength, 1);
  assert.equal(b.isActive, true);

  b.advance(0.02, false);
  assert.equal(b.beatId, 1);

  b.advance(0.02, false); // t = 40ms -> Beat 2
  assert.equal(b.beatId, 2);
  assert.ok(b.eclipseProgress > 0.05 && b.eclipseProgress <= 0.333);

  b.advance(0.03, false); // t = 70ms -> Beat 3
  assert.equal(b.beatId, 3);
  assert.ok(b.waveRadius > 0.001 && b.waveRadius < 1.48);

  b.advance(0.35, false); // >= 366ms -> Idle
  assert.equal(b.beatId, 0);
  assert.equal(b.waveRadius, 2);
  assert.equal(b.eclipseProgress, 1);
  assert.equal(b.isActive, false);

  b.triggerDecree(100, 200, 48);
  b.advance(0.01, true); // reducedMotion bypass
  assert.equal(b.beatId, 0);
  assert.equal(b.waveRadius, 2);
});

test("INK_WORLD_FRAG_SHADER locks 10 Hz boil and world-space pixel uniforms", () => {
  for (const token of [
    "uCameraWorldPx",
    "uResolution / logicScale",
    "uniform vec4 uEclipseParams",
    "uniform vec4 uInkParams0",
    "uBeatState",
    "floor(timeSec * 10.0)",
    "applyThreeBeatImpact",
  ]) {
    assert.ok(INK_WORLD_FRAG_SHADER.includes(token), `missing ${token}`);
  }
});
