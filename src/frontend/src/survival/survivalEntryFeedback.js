import { entryImports } from "./survivalEntryImports.js";

const { cellKey, point, PT } = entryImports;

export function createSurvivalEntryFeedback(run) {
  function showEncounterToast(message, durationMs) {
    const toast = run.$("encounterToast");
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(run.discoveryTimer);
    run.discoveryTimer = setTimeout(() => {
      toast.hidden = true;
    }, durationMs);
  }
  function impact(kind, x, y, dx, dy) {
    const presets = {
      strike: [0.056, 0.47, "#ffe1a3"],
      finisher: [0.091, 0.67, "#ffd18e"],
      boss: [0.127, 0.93, "#ffd1e0"],
      hurt: [0.087, 0.72, "#ff8581"],
    };
    const [stop, power, color] = presets[kind];
    run.hitStop = Math.max(run.hitStop, stop);
    run.trauma = Math.min(1, run.trauma + power);
    run.impulseX = -dx * power * 4;
    run.impulseY = -dy * power * 4;
    run.impactRings.push({ x, y: y - 6, color, age: 0, power });
    shockwave(x, y - 4, power, kind);
    if (kind === "hurt" && run.player) {
      run.player.sqx = 1.16;
      run.player.sqy = 0.84;
    }
  }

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

  function effects(dt) {
    run.trauma = Math.max(0, run.trauma - 2.9 * dt);
    run.impulseX *= Math.exp(-dt * 25);
    run.impulseY *= Math.exp(-dt * 25);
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

  function opaqueTile(x, y) {
    if (!run.containsTile(x, y)) return true;
    const tile = run.terrainTile(x, y);
    const id = cellKey(x, y);
    const build = run.survival?.builds[id];
    return (
      tile === 6 ||
      tile === 9 ||
      build === "wall" ||
      build === "coop" ||
      (build === "gate" && !run.survival.open[id])
    );
  }
  return { showEncounterToast, impact, shockwave, effects, opaqueTile };
}
