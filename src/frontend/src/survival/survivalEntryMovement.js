import { bundleMilestones } from "../core/bundleMilestoneSystem.ts";
import { chemistrySpeed } from "../core/chemistryStatus";
import { temperatureComfort } from "../core/survivalCouplingSystem.ts";
import { chillSpeed } from "../systems/buffs.ts";
import { carriesMythItem } from "../systems/myth/mythEquipment.ts";
import { hasXirang } from "../systems/myth/ritualFacilities.ts";
import { passage } from "../systems/omens/observations.js";
import { omenTravelMultiplier } from "../systems/omens/traditions.js";
import { winterMovementMultiplier } from "../systems/survival.ts";
import { isPlantSolidAt } from "../systems/survival/plantSystem.ts";
import { winterPhase } from "../systems/survival/rhythm.js";
import {
  FIRST_FRONTIER_BIOME,
  solidSurvivalTerrain as solidTerrain,
} from "../systems/survival/survivalBiomes.ts";
import { MAX_HP, SIZE, point } from "./config.js";
import { sacredTerrainSpeed } from "./mythTreeRuntime.js";
import { resetSurvivalImpact } from "./survivalImpact.js";

export function createSurvivalEntryMovement(run) {
  function healingDrop(at) {
    return { x: at.x, y: at.y, contentId: run.healingPickupId, taken: false };
  }

  function newRun() {
    run.player = {
      ...point(run.camp.x, run.camp.y),
      contentId: run.contentId("creature", "hero"),
      hp: MAX_HP,
      dx: 1,
      dy: 0,
      cooldown: 0,
      hurt: 0,
      moving: false,
      walk: 0,
      action: null,
    };
    run.resetCraftJob();
    run.clearPointer();
    run.resetNextWork();
    run.clearPickupNotices();
    run.clearNightThreats();
    run.drops = [];
    run.emberBrazierTime = 0;
    run.lit = new Set();
    run.clearParticles();
    run.resetCamera();
    run.clearFoliage();
    run.clock = 0;
    run.elapsed = 0;
    run.defeated = 0;
    run.flash = 0;
    run.dayTime = 0;
    resetSurvivalImpact(run);
    run.attackBuffer = 0;
    run.interactionBuffered = false;
    run.footTravel = 0;
    run.updateTime();
    run.renderHud();
  }

  function start() {
    run.$("survivalStart").hidden = true;
    newRun();
    run.resumeFromOverlay();
  }

  function tileAt(x, y) {
    return run.terrainTile(Math.floor(x / SIZE), Math.floor(y / SIZE));
  }

  function clearCorner(px, py) {
    const tx = Math.floor(px / SIZE);
    const ty = Math.floor(py / SIZE);
    return !(
      (solidTerrain(run.terrainTile(tx, ty)) &&
        !passage(run.survival, tx, ty)) ||
      (run.mode === "adventure" &&
        run.lit.size < 3 &&
        tx === 35 &&
        ty >= 15 &&
        ty <= 17) ||
      (run.mode === "survival" &&
        (run.buildingBlocks(tx, ty) ||
          isPlantSolidAt(run.plantRegistry, tx, ty)))
    );
  }

  function clearAt(x, y, r = 4) {
    const near = -r;
    const left = x + near;
    const right = x + r;
    const top = y + near;
    const bottom = y + r;
    return (
      clearCorner(left, top) &&
      clearCorner(left, bottom) &&
      clearCorner(right, top) &&
      clearCorner(right, bottom)
    );
  }

  function move(entity, dx, dy, r) {
    let stepX = dx;
    let stepY = dy;
    if (entity.thermal && run.survival) {
      const mult = chillSpeed(entity, run.survival.age);
      stepX *= mult;
      stepY *= mult;
    }
    if (clearAt(entity.x + stepX, entity.y, r)) entity.x += stepX;
    if (clearAt(entity.x, entity.y + stepY, r)) entity.y += stepY;
  }
  return { healingDrop, newRun, start, tileAt, clearAt, move };
}

export function survivalTravelSpeed(run, previousX, previousY) {
  const baseSpeed =
    run.loadout()?.stats?.move ??
    (run.survival?.stock.trailBoots > 0 ? 91 * 1.12 : 91);
  const surface = run.seededWorld?.getTileMeta(
    Math.floor(run.player.x / SIZE),
    Math.floor(run.player.y / SIZE),
  );
  const flooded =
    surface?.biomeId === FIRST_FRONTIER_BIOME &&
    surface.material === "mud" &&
    run.weatherMods.autoWater;
  const sandals = carriesMythItem(run.survival?.stock, "yubu_sandals");
  const stabilized =
    surface?.material === "mud" &&
    (sandals ||
      hasXirang(
        run.survival?.myth,
        Math.floor(previousX / SIZE),
        Math.floor(previousY / SIZE),
      ));
  const walk =
    (stabilized
      ? (surface.walkSpeedMultiplier ?? 1) / 0.88
      : (surface?.walkSpeedMultiplier ?? 1)) *
    (flooded && !stabilized ? 0.8 : 1);
  const speed =
    baseSpeed *
    chemistrySpeed(run.player, true) *
    run.weatherMods.moveSpeedMult *
    (run.elementGrid?.size
      ? run.elementGrid.speed(
          Math.floor(run.player.x / SIZE),
          Math.floor(run.player.y / SIZE),
          walk,
          sandals ? 0 : (surface?.snowDepth ?? 0),
        )
      : walk);
  const thermalComfort = temperatureComfort(run.survival?.survivalCondition);
  const cozyComfort = run.survival
    ? winterMovementMultiplier(
        run.survival,
        run.survival.cozyMode,
        run.keys.has("shift"),
      )
    : 1;
  const comfort =
    thermalComfort < 1 ? Math.min(thermalComfort, cozyComfort) : cozyComfort;
  return (
    speed *
    comfort *
    sacredTerrainSpeed(
      run,
      Math.floor(previousX / SIZE),
      Math.floor(previousY / SIZE),
    ) *
    bundleMilestones.perks(run.survival?.bundleProgress).move *
    omenTravelMultiplier(
      run.survival?.omens,
      run.survival && winterPhase(run.dailyClock, run.dayTime) === "night",
      run.weatherMods.fogAlpha,
      Math.max(run.weatherMods.snowfall, surface?.snowDepth ?? 0),
    )
  );
}
