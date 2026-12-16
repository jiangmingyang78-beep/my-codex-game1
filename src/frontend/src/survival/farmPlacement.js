import { climateForDay } from "../core/cyclePressureSystem.ts";
import { canBuildSnowShelter } from "../systems/myth/ritualFacilities.ts";
import { bundleBlueprintProblem } from "../systems/survival/campProjects.ts";
import { facilities } from "../systems/survival/facilities.ts";
import { STARTER_BERRIES } from "../systems/survival/survivalBiomes.ts";
import { survivalCellKey as cellKey } from "../systems/survival/survivalBiomes.ts";
import { point } from "./config.js";

const solidBuildKinds = new Set([
  "wall",
  "fence",
  "coop",
  "researchDesk",
  "brazier",
  "emberBrazier",
  "miniBeacon",
  "taiping_vat",
  "baoli_stepwell",
  "torii_ward",
  ...Object.keys(facilities),
]);
const buildableTiles = [1, 2, 3, 4, 7];
export function createFarmPlacement(deps, actionState, links) {
  const {
    getSurvivalCamp,
    getWell,
    plans,
    getState,
    terrainTile,
    biomeAt,
    stockCanPay,
    availablePlanCost,
    unlockProblem,
    iceFishingSpotAt,
    cultivatedAt,
    getWildlife,
    getChosenPlan,
    getSurvivalTerrainTag,
  } = deps;
  function onGrass(tile) {
    return tile === 1 || tile === 2 || tile === 4;
  }

  function farmable(x, y) {
    return onGrass(terrainTile(x, y)) && (biomeAt(x, y)?.fertile ?? true);
  }

  function buildingBlocks(x, y) {
    const { survival } = getState();
    const id = cellKey(x, y);
    const b = survival?.builds[id];
    return b === "gate" ? !survival.open[id] : solidBuildKinds.has(b);
  }

  function featureAt(cell) {
    const { seededWorld, survival } = getState();
    return Boolean(
      Object.values(survival?.omens?.facilities ?? {}).some((f) =>
        links.sameTile(cell, f),
      ) ||
        (survival?.omens?.display &&
          links.sameTile(cell, survival.omens.display)) ||
        links.sameTile(cell, getSurvivalCamp()) ||
        links.sameTile(cell, getWell()) ||
        iceFishingSpotAt(cell) ||
        STARTER_BERRIES.some((berry) => links.sameTile(cell, berry)) ||
        seededWorld?.encounters.some((site) =>
          site.props.some((p) => links.sameTile(cell, p)),
        ),
    );
  }

  function cellOverlaps(entity, at) {
    return Math.abs(entity.x - at.x) < 12 && Math.abs(entity.y - at.y) < 12;
  }

  function checkBuildPlacement(cell, type, material) {
    const { survival, player, enemies, weatherMods, dailyClock } = getState();
    const key = getChosenPlan();
    const required = bundleBlueprintProblem(
      survival.bundleProgress,
      survival.campProjects,
      key,
    );
    if (required) return { problem: required };
    const plan = plans[key];
    const locked = unlockProblem(plan.tech, plan.metaUnlock);
    if (locked) return { problem: locked };
    const { x, y } = cell;
    const id = cellKey(x, y);
    const at = point(x, y);
    if (
      key === "kamakura_dome" &&
      !canBuildSnowShelter(
        climateForDay(dailyClock.day).season.id,
        weatherMods.blizzard,
        getSurvivalTerrainTag(x, y) === "snow",
        survival.hunger,
      )
    ) {
      return {
        problem:
          "Kamakura needs snowy ground during winter or a blizzard, and enough fullness to dig.",
      };
    }
    if (!buildableTiles.includes(type))
      return {
        problem:
          type === 5
            ? "Can't build on water. Choose solid ground."
            : "Can't build on this terrain. Choose clear ground.",
      };
    if (
      survival.plots[id] ||
      survival.builds[id] ||
      cultivatedAt(x, y) ||
      featureAt(cell) ||
      getWildlife().some((animal) => animal.id === id)
    ) {
      return { problem: "Select an unoccupied empty space." };
    }
    if (cellOverlaps(player, at))
      return { problem: "Step away from that tile, then build." };
    if (
      survival.animals.some((animal) => cellOverlaps(animal, at)) ||
      enemies.some((enemy) => enemy.hp > 0 && cellOverlaps(enemy, at))
    ) {
      return { problem: "Select an unoccupied empty space." };
    }
    const cost = availablePlanCost(plan, material);
    if (!cost || !stockCanPay(cost)) {
      return {
        problem:
          "Insufficient materials or formulations do not match hand-held materials.",
      };
    }
    return { cost };
  }

  function fenceNeighbors(tx, ty, useCache = true) {
    const { survival } = getState();
    return actionState.fenceMasks.get(survival.builds, tx, ty, useCache);
  }

  return {
    onGrass,
    farmable,
    buildingBlocks,
    featureAt,
    cellOverlaps,
    checkBuildPlacement,
    fenceNeighbors,
  };
}
