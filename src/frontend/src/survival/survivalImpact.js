import {
  decaySurvivalShake,
  kickSurvivalCamera,
  resetSurvivalShake,
} from "./survivalCamera.js";
import { createImpactVfx } from "./survivalImpactVfx.js";

const presets = {
  strike: [0.056, 0.47, "#ffe1a3"],
  finisher: [0.091, 0.67, "#ffd18e"],
  boss: [0.127, 0.93, "#ffd1e0"],
  hurt: [0.087, 0.72, "#ff8581"],
};

export function resetSurvivalImpact(run) {
  run.hitStop = 0;
  resetSurvivalShake(run);
  run.impactRings = [];
  run.fireClock = 0;
}

// Survival uses seconds. Consume real time before scaling the remainder for ink.
export function consumeSurvivalHitStop(run, dt) {
  const frozen = run.hitStop;
  run.hitStop = Math.max(0, frozen - dt);
  return Math.max(0, dt - frozen);
}

export function createSurvivalImpact(run) {
  const vfx = createImpactVfx(run);
  function impact(kind, x, y, dx, dy) {
    const [stop, power, color] = presets[kind];
    run.hitStop = Math.max(run.hitStop, stop);
    kickSurvivalCamera(run, power, dx, dy);
    vfx.burst(kind, x, y, color, power);
  }

  function effects(dt) {
    decaySurvivalShake(run, dt);
    vfx.step(dt);
  }
  return { impact, shockwave: vfx.shockwave, effects };
}
