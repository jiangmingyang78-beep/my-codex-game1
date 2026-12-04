import { climateForDay } from "../core/cyclePressureSystem.ts";
import { refillAtStepwell } from "../systems/myth/mythAutomation.ts";
import { hasXirang } from "../systems/myth/ritualFacilities.ts";
import { campProjectEffects } from "../systems/survival/campProjects.ts";
import { tickCampfireEvent } from "../systems/survival/campfireEvents.ts";
import { tickFacilities } from "../systems/survival/facilities.ts";
import {
  CHUNK_RADIUS,
  CHUNK_SIZE,
  survivalCellCoordinates,
} from "../systems/survival/survivalBiomes.ts";
import { SIZE, WATER_CAPACITY, distance, point } from "./config.js";
import { tickFarmPlot } from "./farmPlotClock.js";
import { growNearSacredTrees } from "./mythTreeRuntime.js";
import { tickSurvivalAutomation } from "./survivalAutomation.js";

export function createSurvivalEntryFarmTick(run) {
  function hit(enemy, damage, x, y) {
    const dx = enemy.x - x;
    const dy = enemy.y - y;
    const range = Math.hypot(dx, dy) || 1;
    run.strikeEnemy(enemy, damage, dx / range, dy / range, true);
  }
  function waterPlant(x, y, moisture) {
    const plant = run.cultivatedAt(x, y);
    if (plant && !plant.stump && plant.stage < 2) {
      plant.wateredSec = Math.max(plant.wateredSec, moisture);
    }
  }
  function updateSurvivalFarms(dt, night, fire) {
    const { facilityStates, builds, plots } = run.survival;
    const winter = climateForDay(run.dailyClock.day).season.id === "winter";
    const worn = tickSurvivalAutomation(run.survival, run.recipes, dt);
    const facilitiesChanged =
      tickFacilities(
        facilityStates,
        builds,
        plots,
        run.recipes,
        run.enemies,
        hit,
        dt,
        SIZE,
        waterPlant,
        false,
      ) || worn;
    if (facilitiesChanged) {
      run.facilityCoverageRevision = (run.facilityCoverageRevision ?? 0) + 1;
    }
    for (const id in plots) {
      const [x, y] = survivalCellCoordinates(id);
      tickFarmPlot(
        plots[id],
        dt,
        night,
        run.weatherMods,
        growNearSacredTrees(run, x, y, night, false),
        hasXirang(run.survival.myth, x, y),
        winter,
      );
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
    const { stock, myth } = run.survival;
    const stepwellRefilled = refillAtStepwell(
      myth,
      stock,
      run.player.x / SIZE - 0.5,
      run.player.y / SIZE - 0.5,
      WATER_CAPACITY,
    );
    const autoRefill =
      !stepwellRefilled &&
      stock.water < WATER_CAPACITY &&
      run.heldTool() === "water" &&
      run.campProjectDone("wellhead") &&
      distance(run.player, point(run.well.x, run.well.y)) <=
        campProjectEffects.wellAutoRefillTiles * SIZE;
    if (stepwellRefilled || autoRefill) {
      stock.water = WATER_CAPACITY;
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
    if (story) run.campfireToast.show(story.text, story.speaker);
    run.saveTime += dt;
    const checkpoint =
      run.collectGroundItems() ||
      stepwellRefilled ||
      autoRefill ||
      run.saveTime >= 5;
    if (checkpoint) run.saveTime = 0;
    if (checkpoint || story || facilitiesChanged) run.writeSave();
    run.survivalHud();
  }
  return { updateSurvivalFarms };
}
