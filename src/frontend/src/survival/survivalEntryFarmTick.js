import { entryImports } from "./survivalEntryImports.js";

const {
  campProjectEffects,
  tickCampfireEvent,
  CHUNK_RADIUS,
  CHUNK_SIZE,
  SIZE,
  WATER_CAPACITY,
  distance,
  point,
} = entryImports;

export function createSurvivalEntryFarmTick(run) {
  function updateSurvivalFarms(dt, night, fire) {
    for (const plot of Object.values(run.survival.plots)) {
      if (run.weatherMods.autoWater) plot.water = Math.max(plot.water, 12);
      if (!plot.crop || plot.growth >= 24) continue;
      if (!night && plot.water > 0) {
        plot.growth = Math.min(
          24,
          plot.growth + dt * 1.32 * run.weatherMods.plantGrowthMult,
        );
      }
      if (!run.weatherMods.autoWater) {
        plot.water = Math.max(0, plot.water - dt * (night ? 0.28 : 1));
      }
    }
    for (const [i, a] of run.survival.animals.entries()) {
      run.progressAnimal(a, dt);
      if (
        Math.abs(a.x - run.player.x) > CHUNK_SIZE * SIZE * CHUNK_RADIUS ||
        Math.abs(a.y - run.player.y) > CHUNK_SIZE * SIZE * CHUNK_RADIUS
      ) {
        continue;
      }
      const cycle = run.survival.age * 0.6 + i * 2.2;
      const anchor = a.roost ?? a.home;
      const aim = {
        x: anchor.x + Math.cos(cycle) * 10,
        y: anchor.y + Math.sin(cycle) * 10,
      };
      const len = distance(a, aim);
      if (len > 1) {
        run.move(
          a,
          ((aim.x - a.x) / len) * 7 * dt,
          ((aim.y - a.y) / len) * 7 * dt,
          3,
        );
      }
    }
    const autoRefill =
      run.survival.stock.water < WATER_CAPACITY &&
      run.heldTool() === "water" &&
      run.campProjectDone("wellhead") &&
      distance(run.player, point(run.well.x, run.well.y)) <=
        campProjectEffects.wellAutoRefillTiles * SIZE;
    if (autoRefill) {
      run.survival.stock.water = WATER_CAPACITY;
      run.sound("heal");
    }
    run.updatePeacefulVisitors(night, fire);
    run.updateIceFishing(dt);
    const story = tickCampfireEvent(run.survival.campfireStory, dt, {
      seed: run.survival.seed ?? 0,
      age: run.survival.age,
      player: run.player,
      fire,
      night,
      still: !run.player.moving && !run.player.action && !run.getCraftJob(),
      safe:
        run.player.hp > 0 &&
        run.player.hurt <= 0 &&
        run.survival.raid.stage !== "active" &&
        !run.enemies.some(
          (e) => e.hp > 0 && distance(e, run.player) < 6 * SIZE,
        ) &&
        !run.enemyProjectiles.some((e) => distance(e, run.player) < 3 * SIZE) &&
        !run.enemyAoeZones.some((e) => distance(e, run.player) <= e.radius),
    });
    if (story) {
      run.campfireToast.show(story.text, story.speaker);
      run.writeSave();
    }
    run.saveTime += dt;
    if (run.collectGroundItems() || autoRefill || run.saveTime >= 5) {
      run.saveTime = 0;
      run.writeSave();
    }
    run.survivalHud();
  }
  return { updateSurvivalFarms };
}
