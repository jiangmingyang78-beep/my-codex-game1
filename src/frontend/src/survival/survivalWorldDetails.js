import { climateForDay } from "../core/cyclePressureSystem.ts";
import { hasXirang } from "../systems/myth/ritualFacilities.ts";
import {
  plantGrowthFactors,
  plantWarmth,
} from "../systems/survival/plantGrowth.ts";
import { getPlantDef } from "../systems/survival/plantSystem.ts";
import { winterPhase } from "../systems/survival/rhythm.js";
import { survivalCellKey as cellKey } from "../systems/survival/survivalBiomes.ts";
import { SIZE, wildForageYield } from "./config.js";
import { farmPlotGrowth } from "./farmPlotClock.js";
import { growNearSacredTrees } from "./mythTreeRuntime.js";
import { plantWarmthDetail } from "./plantWarmthDetail.js";
import { survivalBuildInspection } from "./survivalBuildInspection.js";
import { survivalCampSiteDetails } from "./survivalCampSiteDetails.js";
import { survivalEnemyDetails } from "./survivalEnemyDetails.js";
import { survivalPileDetails } from "./survivalPileDetails.js";
import { plantSpaceClear } from "./survivalPlantSpace.js";
import { tilledSoilDetails } from "./survivalTilledSoilDetails.js";
import { terrainHarvestWork } from "./terrainHarvestWork.js";
import { wheatClimateMultiplier } from "./wheatClimate.js";

const factor = (value) => `×${Number(value.toFixed(2))}`;
const seconds = (n) => `${Math.ceil(n)} s`;

export function survivalWorldDetails(run, index) {
  function pick() {
    const enemy = run.pointedEnemy();
    if (enemy) return { key: enemy.id, enemy };
    const cell = run.hoverCell();
    if (!cell || !run.containsTile(cell.x, cell.y)) return null;
    return { key: cellKey(cell.x, cell.y), cell };
  }

  function plantDetails(plant) {
    const def = getPlantDef(plant.plantId);
    if (plant.stump)
      return {
        title: def.name,
        rows: [
          ["State", "Stump"],
          ["Durability", `${plant.hp} / ${def.stumpHp}`],
        ],
      };
    const weather = run.weatherMods;
    const warm = plantWarmth(plant, run.survivalHeatSources(), SIZE);
    const habitat = run.localPlantGrowth(plant);
    const bonuses = plantGrowthFactors(plant, def, weather, warm, habitat);
    const rate =
      bonuses.climate *
      bonuses.warmth *
      bonuses.favorite *
      bonuses.moisture *
      bonuses.fertilizer *
      bonuses.habitat;
    const remaining =
      def.stageSec.slice(plant.stage).reduce((sum, n) => sum + n, 0) -
      plant.growthSec;
    const blocked =
      plant.stage === 1 && def.solid && !plantSpaceClear(run, plant);
    const growing = plant.stage < 2;
    const water = growing
      ? weather.autoWater
        ? " · Watered by weather"
        : plant.wateredSec > 0
          ? ` · ${seconds(plant.wateredSec)} left`
          : " · Dry"
      : "";
    const fertilizer =
      growing && plant.fertilizedSec > 0
        ? ` · ${seconds(plant.fertilizedSec)} left`
        : "";
    return {
      title: def.name,
      rows: [
        [
          "Growth remaining",
          plant.stage === 2
            ? "Mature"
            : blocked
              ? "Paused · needs clear space"
              : rate > 0
                ? `~${seconds(remaining / rate)} at current rate`
                : "Paused",
        ],
        ...(plant.stage === 2 &&
        def.harvestMode === "fell" &&
        plant.plantId !== "shinboku_cedar"
          ? [["Durability", `${plant.hp} / ${def.chopHp}`]]
          : []),
        ["Weather", `${weather.name} ${factor(bonuses.climate)}`],
        ["Water", `${factor(bonuses.moisture)}${water}`],
        ["Warmth", plantWarmthDetail(bonuses.warmth, warm, plant)],
        ["Preferred weather", factor(bonuses.favorite)],
        ["Fertilizer", `${factor(bonuses.fertilizer)}${fertilizer}`],
        ["Habitat", factor(habitat)],
      ],
    };
  }

  function read(target) {
    const { survival } = run;
    if (target.enemy) return survivalEnemyDetails(run, index, target.enemy);
    const { x, y } = target.cell;
    const id = cellKey(x, y);
    const plant = run.cultivatedAt(x, y);
    if (plant) return plantDetails(plant);
    const plot = survival.plots[id];
    if (plot?.crop) {
      const night = winterPhase(run.dailyClock, run.dayTime) === "night";
      const weather = run.weatherMods;
      const effectiveClimate = wheatClimateMultiplier(
        weather.plantGrowthMult,
        hasXirang(survival.myth, x, y),
        climateForDay(run.dailyClock.day).season.id === "winter",
      );
      const improvedClimate = effectiveClimate > weather.plantGrowthMult;
      const env = farmPlotGrowth(
        plot,
        night,
        improvedClimate
          ? { ...weather, plantGrowthMult: effectiveClimate }
          : weather,
      );
      const nextStep = night
        ? env.watered
          ? "Wait for daylight."
          : "Water the soil, then wait for daylight."
        : env.watered
          ? null
          : "Use the Watering Can on this plot.";
      const treeGrowth =
        env.seconds && !night
          ? growNearSacredTrees(run, x, y, night, false)
          : 1;
      return {
        title: run.contentById.get(plot.crop).name,
        rows: [
          [
            "Growth remaining",
            env.remaining <= 0
              ? "Ready to harvest"
              : env.seconds === null
                ? "Paused"
                : `~${seconds(env.seconds / treeGrowth)} at current rate`,
          ],
          [
            "Moisture",
            run.weatherMods.autoWater
              ? "Weather keeps soil moist"
              : env.watered
                ? `Watered · ${seconds(plot.water)}`
                : "Dry",
          ],
          ["Daylight", night ? "Night" : "Daylight"],
          ...(env.seconds === null && nextStep
            ? [["Next step", nextStep]]
            : []),
          [
            "Weather",
            `${run.weatherMods.name} ${factor(run.weatherMods.plantGrowthMult)}`,
          ],
          ...(improvedClimate && env.seconds
            ? [
                [
                  "Xirang soil",
                  `Winter growth floor ${factor(effectiveClimate)}`,
                ],
              ]
            : []),
          ...(treeGrowth !== 1
            ? [["Nearby tree warmth", factor(treeGrowth)]]
            : []),
        ],
      };
    }
    if (survival.builds[id]) return survivalBuildInspection(run, id);
    const campSite = survivalCampSiteDetails(run, target.cell);
    if (campSite) return campSite;
    const tile = run.terrainTile(x, y);
    const pile = survival.groundItems[id];
    if (pile) return survivalPileDetails(pile, survival.age, run.stockLabels);
    if (plot) return tilledSoilDetails(survival.stock.seed);
    const regrowth = survival.wildPlantTimers[id] - survival.age;
    const wild = run.wildPlantAt(x, y, tile, undefined, regrowth > 0);
    if (wild)
      return {
        title: run.wildPlants[wild].name,
        rows: [
          regrowth > 0
            ? ["Regrowth", `Ready in ${seconds(regrowth)}`]
            : ["Harvest", `${run.stockLabels[wild]} ×${wildForageYield}`],
        ],
      };
    const resource = run.harvestResource(tile);
    if (!resource) return null;
    const ore = run.veinAt(x, y, tile);
    const material =
      resource.tool === "pick" ? run.rockMaterial(x, y, tile) : null;
    const work = terrainHarvestWork(
      resource,
      tile,
      material,
      survival.stock,
      () => run.heldQuickItem(),
    );
    const remaining = resource.hits - (run.getNaturalHits().get(id) ?? 0);
    const status = work.allowed
      ? [
          "Strikes to harvest",
          String(Math.ceil(remaining / work.workPerStrike)),
        ]
      : [
          "Tool required",
          ore === "frostOre"
            ? `Carry a ${run.stockLabels.copperPick} or hold a ${run.stockLabels.vajra_rod}.`
            : "Use a stronger tool.",
        ];
    return {
      title:
        (ore ? run.oreTypes[ore]?.name : null) ?? run.terrainContent[tile].name,
      rows: [status],
    };
  }

  return {
    pick,
    read,
    enabled: () => run.mode === "survival" && run.phase === "play",
  };
}
