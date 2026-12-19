import { point } from "./config.js";
import { PT } from "./particles.js";

export function emitSurvivalParticle(run, { type, x, y, payload }) {
  if (
    payload.kind === "fishing_bite" &&
    run.fishingSplash.trigger(x, y, run.tick)
  )
    return;
  const ember = type === "camp.ember";
  run.sparks(
    x,
    y - 3,
    payload.color ?? "#bfdfab",
    payload.count ?? 3,
    ember ? "ember" : payload.material === "water" ? "water" : "wood",
  );
}

export function createImpactVfx(run) {
  function shockwave(x, y, power, kind) {
    run.pushParticles(x, y, power * 0.85, 30 + power * 34);
    run.shockFoliage(x, y, power, 26 + power * 30);
    const c = kind === "hurt" ? "#ff8581" : "#ffe1a3";
    run.spawn(
      PT.star,
      x,
      y,
      4,
      0,
      0,
      0,
      0.12,
      "#ffffff",
      c,
      6 + power * 5,
      1,
      0,
      0,
      0,
      1,
    );
  }

  function burst(kind, x, y, color, power) {
    run.impactRings.push({ x, y: y - 6, color, age: 0, power });
    shockwave(x, y - 4, power, kind);
    if (kind === "hurt" && run.player) {
      run.player.sqx = 1.16;
      run.player.sqy = 0.84;
    }
  }

  function step(dt) {
    run.flash = Math.max(0, run.flash - dt);
    for (let i = run.impactRings.length - 1; i >= 0; i--) {
      const ring = run.impactRings[i];
      ring.age += dt;
      if (ring.age > 0.28) run.impactRings.splice(i, 1);
    }
    run.stepParticles(dt);
    run.ambientTick(dt);
    run.stepFoliage(dt);
    if (run.player) {
      if (run.player.sqx === undefined) {
        run.player.sqx = 1;
        run.player.sqy = 1;
        run.player._act = null;
        run.player._mov = false;
      }
      if (run.player.action !== run.player._act) {
        run.player._act = run.player.action;
        if (run.player.action) {
          run.player.sqx = 0.9;
          run.player.sqy = 1.1;
        }
      }
      if (run.player._mov && !run.player.moving) {
        run.player.sqx = 1.07;
        run.player.sqy = 0.93;
      }
      run.player._mov = run.player.moving;
      const ease = 1 - Math.exp(-dt * 16);
      run.player.sqx += (1 - run.player.sqx) * ease;
      run.player.sqy += (1 - run.player.sqy) * ease;
    }
    if (run.phase === "play" && dt > 0) run.pushFoliageByActors(dt);
    if (run.phase === "play" && run.survival?.fuel > 0) {
      run.fireClock += dt * run.weatherMods.fireDrainMult;
      if (run.fireClock >= 0.13) {
        run.fireClock -= 0.13;
        const at = point(run.camp.x, run.camp.y);
        if (run.inView(at.x, at.y))
          run.sparks(at.x, at.y - 3, "#ed995b", 1, "ember");
      }
    }
  }

  return { shockwave, burst, step };
}
