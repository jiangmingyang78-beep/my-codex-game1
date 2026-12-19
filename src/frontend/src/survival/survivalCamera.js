import { WORLD_MAX, WORLD_MIN } from "../systems/survival/survivalBiomes.ts";
import { HEIGHT, SIZE, WIDTH, clamp } from "./config.js";

export function resetSurvivalShake(run) {
  run.trauma = 0;
  run.impulseX = 0;
  run.impulseY = 0;
}

// Multiple hits add trauma but the latest direction replaces the impulse.
export function kickSurvivalCamera(run, power, dx, dy) {
  run.trauma = Math.min(1, run.trauma + power);
  run.impulseX = -dx * power * 4;
  run.impulseY = -dy * power * 4;
}

export function decaySurvivalShake(run, dt) {
  run.trauma = Math.max(0, run.trauma - 2.9 * dt);
  run.impulseX *= Math.exp(-dt * 25);
  run.impulseY *= Math.exp(-dt * 25);
}

// Keep the shared viewport in place. Input, culling and spawn checks read it too.
export function followSurvivalCamera(state, actionState) {
  const {
    mode,
    player,
    camera,
    frameDt,
    tick,
    shakeEnabled,
    reducedMotion,
    trauma,
    impulseX,
    impulseY,
  } = state;
  const canShake = shakeEnabled && !reducedMotion;
  const shaking = canShake ? trauma * trauma : 0;
  const min = mode === "survival" ? WORLD_MIN * SIZE : 0;
  const right = (mode === "survival" ? WORLD_MAX : WIDTH) * SIZE;
  const bottom = (mode === "survival" ? WORLD_MAX : HEIGHT) * SIZE;
  const camTX = clamp(player.x - 192, min, right - 384);
  const camTY = clamp(player.y - 112, min, bottom - 224);
  if (
    actionState.camSX === null ||
    Math.abs(camTX - actionState.camSX) > 110 ||
    Math.abs(camTY - actionState.camSY) > 110
  ) {
    actionState.camSX = camTX;
    actionState.camSY = camTY;
  } else {
    const follow = 1 - Math.exp(-frameDt * 10);
    actionState.camSX += (camTX - actionState.camSX) * follow;
    actionState.camSY += (camTY - actionState.camSY) * follow;
  }
  camera.x = Math.round(
    actionState.camSX +
      (canShake ? impulseX : 0) +
      Math.sin(tick * 61) * 6.5 * shaking,
  );
  camera.y = Math.round(
    actionState.camSY +
      (canShake ? impulseY : 0) +
      Math.sin(tick * 47 + 1.2) * 5 * shaking,
  );
}
