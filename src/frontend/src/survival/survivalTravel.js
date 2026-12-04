import { bundleMilestones } from "../core/bundleMilestoneSystem.ts";
import { temperatureComfort } from "../core/survivalCouplingSystem.ts";
import { carriesMythItem } from "../systems/myth/mythEquipment.ts";
import { hasXirang } from "../systems/myth/ritualFacilities.ts";
import { omenTravelMultiplier } from "../systems/omens/traditions.js";
import { winterMovementMultiplier } from "../systems/survival.ts";
import { winterPhase } from "../systems/survival/rhythm.js";
import { FIRST_FRONTIER_BIOME } from "../systems/survival/survivalBiomes.ts";
import { SIZE } from "./config.js";
import { sacredTerrainSpeed } from "./mythTreeRuntime.js";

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
