import {
  plantGrowthFactors,
  plantWarmth,
} from "../systems/survival/plantGrowth.ts";
import { getPlantDef } from "../systems/survival/plantSystem.ts";
import { winterPhase } from "../systems/survival/rhythm.js";
import { survivalCellKey as cellKey } from "../systems/survival/survivalBiomes.ts";
import { SIZE } from "./config.js";
import { farmPlotGrowth } from "./farmPlotClock.js";
import { survivalBuildingDetails } from "./survivalBuildingDetails.js";
import { survivalCampSiteDetails } from "./survivalCampSiteDetails.js";
import { survivalEnemyDetails } from "./survivalEnemyDetails.js";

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
          ["Durability", String(plant.hp)],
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
      plant.stage === 1 && def.solid && !run.canMatureSurvivalPlant(plant);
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
        ["Weather", `${weather.name} ${factor(bonuses.climate)}`],
        ["Water", factor(bonuses.moisture)],
        [
          "Warmth",
          `${factor(bonuses.warmth)}${bonuses.protectedFromFrost ? " · Frost protected" : ""}`,
        ],
        ["Preferred weather", factor(bonuses.favorite)],
        ["Fertilizer", factor(bonuses.fertilizer)],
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
      const env = farmPlotGrowth(plot, night, run.weatherMods);
      return {
        title: run.contentById.get(plot.crop).name,
        rows: [
          [
            "Growth remaining",
            env.remaining <= 0
              ? "Ready to harvest"
              : env.seconds === null
                ? "Paused"
                : `~${seconds(env.seconds)} at current rate`,
          ],
          [
            "Moisture",
            env.watered ? `Watered · ${seconds(plot.water)}` : "Dry",
          ],
          ["Daylight", night ? "Night" : "Daylight"],
          [
            "Weather",
            `${run.weatherMods.name} ${factor(run.weatherMods.plantGrowthMult)}`,
          ],
        ],
      };
    }
    if (survival.builds[id])
      return survivalBuildingDetails(run, id, survival.builds[id]);
    const campSite = survivalCampSiteDetails(run, target.cell);
    if (campSite) return campSite;
    const tile = run.terrainTile(x, y);
    const pile = survival.groundItems[id];
    if (pile)
      return {
        title: "Ground items",
        rows: Object.entries(pile.items).map(([item, count]) => [
          run.stockLabels[item],
          String(count),
        ]),
      };
    const wild = run.wildPlantAt(x, y, tile);
    if (wild)
      return {
        title: run.wildPlants[wild].name,
        rows: [["Harvest", run.stockLabels[wild]]],
      };
    const resource = run.harvestResource(tile);
    if (!resource) return null;
    const ore = run.veinAt(x, y, tile);
    return {
      title:
        (ore ? run.oreTypes[ore]?.name : null) ?? run.terrainContent[tile].name,
      rows: [
        [
          "Work remaining",
          `${resource.hits - (run.getNaturalHits().get(id) ?? 0)} / ${resource.hits} hits`,
        ],
      ],
    };
  }

  return {
    pick,
    read,
    enabled: () => run.mode === "survival" && run.phase === "play",
  };
}
