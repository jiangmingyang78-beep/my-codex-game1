import { carriesMythItem } from "../systems/myth/mythEquipment.ts";
import { respondToVatFires } from "./ritualFacilityRuntime.js";
import { entryImports } from "./survivalEntryImports.js";

const {
  cellKey,
  point,
  PT,
  toVfxEvent,
  tickExposure,
  elementalRules,
  neighbors,
  SIZE,
} = entryImports;
const firewashResistance = { burn: 1 };
import { chemistryVisual, inkGestureVisual } from "../core/vfxBridge";
import { stepSurvivalChemistry } from "./elementChemistry.js";

const sandalResistance = { chill: 1 };
const clothingResistance = { burn: 1, chill: 1 };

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

export function createSurvivalEntryElements(run) {
  function presentElements(events) {
    let steam = 0;
    const playing = new Set();
    for (const event of events) {
      run.elementMarks.apply(event);
      const gesture = inkGestureVisual(event);
      if (gesture) {
        run.inkGestureMark = { gesture, begin: run.clock };
        run.sound(
          gesture.gesture === "slash"
            ? "swing"
            : gesture.gesture === "seal"
              ? "seal"
              : "frost",
        );
      }
      const chemical = chemistryVisual(event);
      if (chemical && !playing.has(chemical.sound)) {
        playing.add(chemical.sound);
        run.sound(chemical.sound);
      }
      if (chemical && event.type !== "element.cue.steam_burst") {
        const output = toVfxEvent(event);
        run.sparks(
          event.x,
          event.y,
          chemical.color,
          5,
          "magic",
          output?.payload.dx ?? 0,
          output?.payload.dy ?? 0,
        );
      }
      if (
        (event.type === "element.steam" ||
          event.type === "element.cue.steam_burst") &&
        steam < 4
      ) {
        const particle = toVfxEvent(event);
        if (particle) {
          run.spawn(
            PT.puff,
            particle.x,
            particle.y,
            1,
            0,
            0,
            9,
            0.55,
            particle.payload.color ?? "#cadbd9",
            "#9caeaf",
            1,
            3,
            0,
            1,
          );
          steam++;
        }
      }
    }
  }

  function igniteBesideTorch(x, y) {
    const events = [];
    for (const [dx, dy] of neighbors) {
      run.elementGrid.chemistry.requestHeat(x + dx, y + dy);
      if (run.elementTerrain.flammable(x + dx, y + dy))
        run.navigation.ignite(x + dx, y + dy, events);
    }
    respondToVatFires(run, events);
    presentElements(events);
  }

  function survivalElementStep(dt, freeze = false, sleeping = false) {
    const x = Math.floor(run.player.x / SIZE);
    const y = Math.floor(run.player.y / SIZE);
    run.elementGrid.observePlayer(x, y, run.elementTerrain);
    const events = [];
    stepSurvivalChemistry(run, dt, events, sleeping);
    if (
      !freeze &&
      !run.elementGrid.size &&
      !run.elementGrid.water.activeChunks
    ) {
      presentElements(events);
      return;
    }
    if (freeze && run.elementTerrain.snowy(x, y))
      run.navigation.freeze(x, y, events);
    if (!run.elementGrid.size && !run.elementGrid.water.activeChunks) {
      presentElements(events);
      return;
    }
    run.elementGrid.advance(
      dt,
      run.weatherMods,
      run.elementTerrain,
      events,
      sleeping
        ? undefined
        : () => {
            respondToVatFires(run, events);
            const at = (actor) =>
              run.elementGrid.at(
                Math.floor(actor.x / SIZE),
                Math.floor(actor.y / SIZE),
              );
            const cloak = carriesMythItem(run.survival.stock, "firewash_cloak");
            const sandals = carriesMythItem(run.survival.stock, "yubu_sandals");
            tickExposure(
              run.player,
              run.survival.age,
              elementalRules.stepSec,
              at(run.player),
              cloak
                ? sandals
                  ? clothingResistance
                  : firewashResistance
                : sandals
                  ? sandalResistance
                  : undefined,
              () => {
                run.player.hp = Math.max(0, run.player.hp - 1);
                run.flash = 0.15;
                run.renderHud();
                if (!run.player.hp) run.finish(false);
              },
            );
            for (const enemy of run.enemies) {
              if (enemy.hp > 0) {
                tickExposure(
                  enemy,
                  run.survival.age,
                  elementalRules.stepSec,
                  at(enemy),
                  enemy._def?.elementResistance,
                  () => {
                    enemy.hp = Math.max(0, enemy.hp - 1);
                    if (!enemy.hp && (enemy.raid || enemy.encounterEnemyKey)) {
                      if (enemy.raid) run.tickRaid();
                      run.writeSave();
                    }
                  },
                );
              }
            }
          },
    );
    presentElements(events);
  }
  return { presentElements, igniteBesideTorch, survivalElementStep };
}
