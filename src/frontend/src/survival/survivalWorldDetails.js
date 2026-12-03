import {
  campProjectEffects,
  hearth,
} from "../systems/survival/campProjects.ts";
import { canProcess, facilities } from "../systems/survival/facilities.ts";
import {
  plantGrowthFactors,
  plantWarmth,
} from "../systems/survival/plantGrowth.ts";
import { getPlantDef } from "../systems/survival/plantSystem.ts";
import { winterPhase } from "../systems/survival/rhythm.js";
import {
  survivalCellKey as cellKey,
  survivalCellCoordinates,
} from "../systems/survival/survivalBiomes.ts";
import { SIZE, buildLightRadius, point } from "./config.js";
import { farmPlotGrowth } from "./farmPlotClock.js";
import { survivalLookupName } from "./survivalLookupIndex.js";

const factor = (value) => `×${Number(value.toFixed(2))}`;
const seconds = (n) => `${Math.ceil(n)} s`;
const progress = (have, max) => `${Math.floor((100 * have) / max)}%`;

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

  function buildingDetails(id, kind) {
    const { survival } = run;
    const def = facilities[kind];
    const state = survival.facilityStates[id];
    const rows = [];
    if (def) rows.push(["Durability", `${state.hp} / ${def.hp}`]);
    else rows.push(["Condition", "Intact"]);
    if (buildLightRadius[kind])
      rows.push([
        "Light radius",
        `${(buildLightRadius[kind] / SIZE).toFixed(1)} tiles`,
      ]);
    if (def?.radius)
      rows.push([
        def.kind === "process" ? "Access radius" : "Influence radius",
        `${def.radius / SIZE} tiles`,
      ]);
    if (def?.kind === "process") {
      const recipe = run.recipes[def.recipe];
      const output = run.stockLabels[def.recipe];
      rows.push(
        ["Output", `${output} ×${recipe.count}`],
        ["Production", progress(state.progress, def.seconds)],
        [
          "Status",
          state.job === "ready"
            ? "Output blocked · Collect at machine"
            : state.hp <= 0
              ? "Worn out"
              : canProcess(state, def.recipe, recipe)
                ? "Processing"
                : "Waiting for input or storage space",
        ],
      );
    }
    if (def?.kind === "defense")
      rows.push(["Charge", progress(state.progress, def.seconds)]);
    if (kind === "coop") {
      const at = point(...survivalCellCoordinates(id));
      const animals = survival.animals.filter(
        (animal) => animal.home.x === at.x && animal.home.y === at.y,
      );
      for (const animal of animals)
        rows.push([
          run.contentById.get(animal.kind).name,
          animal.ready ? "Ready to collect" : `Feed progress ${animal.feed}`,
        ]);
    }
    return { title: run.plans[kind].name, rows };
  }

  function read(target) {
    const { survival } = run;
    if (target.enemy) {
      const enemy = target.enemy;
      if (enemy.hp <= 0 || !run.enemies.includes(enemy)) return null;
      const def = enemy._def;
      if (!def) return null;
      const loot = index.enemyDrops(enemy.enemyId);
      return {
        title: def.name,
        rows: [
          ["Health", `${enemy.hp} / ${enemy.max}`],
          ...loot.map((drop) => [
            survivalLookupName(run, drop.id),
            `×${drop.count} · ${drop.chance * 100}%`,
          ]),
          ...(!loot.length ? [["Drops", "None"]] : []),
        ],
      };
    }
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
    if (survival.builds[id]) return buildingDetails(id, survival.builds[id]);
    if (run.sameTile(target.cell, run.survivalCamp)) {
      return {
        title: run.camp.name,
        rows: [
          ["Fuel", `${Math.ceil(survival.fuel)} / ${hearth.capacity}`],
          ["Light", `${(run.mainCampCircle().radius / SIZE).toFixed(1)} tiles`],
        ],
      };
    }
    if (run.sameTile(target.cell, run.well)) {
      return {
        title: run.well.name,
        rows: [
          [
            "Automatic refill",
            run.campProjectDone("wellhead")
              ? `${campProjectEffects.wellAutoRefillTiles} tiles`
              : "Requires the restored well",
          ],
        ],
      };
    }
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
