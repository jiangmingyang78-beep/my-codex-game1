import { campActions } from "../adapters/campActions";
import { bundleMilestones } from "../core/bundleMilestoneSystem.ts";
import { drawIsolatedStream } from "../core/rngStreams.ts";
import {
  invalidateSacredTrees,
  recordSacredLogging,
  trackedSacredTrees,
} from "../systems/myth/sacredTrees.ts";
import {
  chopPlantAt,
  fertilizeFarmPlot,
  fertilizePlantAt,
  getFertilizerDef,
  getPlantBySeed,
  getPlantDef,
  plantFromSeed,
  tileKey,
} from "../systems/survival/plantSystem.ts";
import { HARVEST_INTERVAL, PLACE_INTERVAL } from "./config.js";

const terrainList = new Intl.ListFormat("en-US", { type: "disjunction" });

export function createFarmCultivatedTools(deps, actionState, links, rawDeps) {
  const {
    removedResources,
    incrementObstacleVersion,
    isSurvivalNearWater,
    getSurvivalTerrainTag,
    sparks,
    actionAt,
    dropGroundItems,
    getWildlife,
    heldQuickItem,
    getState,
    igniteBesideTorch,
  } = deps;
  function actPlant(cell, tick, plantRegistry, x, y, id, at, s, plot, build) {
    const itemId = heldQuickItem()?.key;
    if (!itemId || !s[itemId]) {
      links.say("The seedlings in hand are exhausted.", "denied");
      return;
    }
    if (
      build ||
      plot?.crop ||
      links.featureAt(cell) ||
      getWildlife().some((animal) => animal.id === id)
    ) {
      links.say("Choose an empty tile for planting.", "denied");
      return;
    }
    const nearWater = isSurvivalNearWater(x, y);
    const terrain = getSurvivalTerrainTag(x, y, nearWater);
    const planted = plantFromSeed(
      plantRegistry,
      x,
      y,
      itemId,
      terrain,
      nearWater,
    );
    if (!planted) {
      const def = getPlantBySeed(itemId);
      if (
        def?.requiresNearWater &&
        nearWater &&
        def.allowedTerrain.includes(terrain) &&
        plantRegistry.has(tileKey(x, y))
      ) {
        links.say(
          `This tile is occupied. Choose an empty ${def.allowedTerrain.join(" or ")} tile near water.`,
          "denied",
        );
        return;
      }
      if (def && !def.requiresNearWater) {
        const plant = plantRegistry.get(tileKey(x, y));
        const message = plant?.stump
          ? "Clear this stump before planting here."
          : plant
            ? "A plant already grows here. Choose an empty tile."
            : `Plant ${deps.stockLabels[itemId]} on ${terrainList.format(def.allowedTerrain)}.`;
        links.say(message, "denied");
        return;
      }
      links.say(
        def?.requiresNearWater
          ? "The raspberry must be planted in a swamp or shore with water in two grids."
          : "The terrain is not suitable for this seedling or for plants already present.",
        "denied",
      );
      return;
    }
    s[itemId]--;
    actionState.nextWork = tick + PLACE_INTERVAL;
    actionAt("dig", at, "hoe");
    sparks(at.x, at.y, "#9cc694", 7, "wood");
    links.say(
      `Planted ${getPlantDef(planted.plantId).name}. Water and fertilizer help it grow faster.`,
      "grass",
    );
    return true;
  }

  function actFertilize(tick, plantRegistry, x, y, at, s, plant, plot) {
    const itemId = heldQuickItem()?.key;
    const fertilizer = getFertilizerDef(itemId);
    if (!fertilizer || !s[itemId]) {
      links.say("The fertilizer in your hands is exhausted.", "denied");
      return;
    }
    if (
      plant &&
      getPlantDef(plant.plantId).solid &&
      !rawDeps.canMatureSurvivalPlant(plant)
    ) {
      links.say(
        "Clear the seedling's tile before fertilizing. No fertilizer used.",
        "denied",
      );
      return;
    }
    incrementObstacleVersion(x, y);
    if (
      !fertilizePlantAt(plantRegistry, x, y, itemId) &&
      !fertilizeFarmPlot(plot, itemId)
    ) {
      links.say(
        "Fertilizer is only used in the form of plants that are not yet mature.",
        "denied",
      );
      return;
    }
    s[itemId]--;
    actionState.nextWork = tick + PLACE_INTERVAL;
    actionAt("reach", at, "hand");
    sparks(at.x, at.y - 3, "#ffc887", 10, "ember");
    links.say(
      itemId === "sacred_ash"
        ? "Sacred Ash greatly advanced this crop's growth."
        : fertilizer.advanceFullStage
          ? "The rest of the remains are warm and fattening up one step and fighting against the snow  seconds."
          : "Ash compost drives 45 seconds to grow and accelerates the next 180 seconds.",
      "heal",
    );
    return true;
  }

  function actChopPlant(survival, tick, plantRegistry, x, y, id, at) {
    const target = deps.cultivatedAt(x, y);
    if (target?.plantId === "shinboku_cedar") {
      if (actionState.pointerPress) actionState.pointerPress.workedCell = true;
      links.say("A Shinboku Cedar is protected by its sacred rope.", "denied");
      return false;
    }
    incrementObstacleVersion(x, y);
    const result = chopPlantAt(plantRegistry, x, y, () =>
      drawIsolatedStream(survival.plantLoot),
    );
    if (!result) {
      links.say("This category has no vegetation to clear.", "denied");
      return;
    }
    const def = getPlantDef(result.plant.plantId);
    actionState.nextWork =
      tick +
      HARVEST_INTERVAL / bundleMilestones.perks(survival.bundleProgress).gather;
    actionAt("chop", at, def.harvestMode === "fell" ? "axe" : "hoe");
    sparks(at.x, at.y - 4, "#c8a67e", result.action === "hit" ? 6 : 12, "wood");
    if (result.action === "hit") {
      const max = result.plant.stump ? def.stumpHp : def.chopHp;
      links.say(
        def.id === "fusang_sapling"
          ? "Felling the Fusang will scatter burning embers."
          : `${def.name}${result.plant.stump ? " stump" : ""} · ${result.plant.hp}/${max} HP`,
        "hit",
      );
    } else {
      if (result.action === "felled") {
        recordSacredLogging(
          survival,
          trackedSacredTrees(plantRegistry, survival.age),
          x,
          y,
          getState().dailyClock.day,
        );
        if (def.id === "fusang_sapling") igniteBesideTorch(x, y);
      }
      invalidateSacredTrees(plantRegistry);
      if (actionState.pointerPress) actionState.pointerPress.workedCell = true;
      if (
        result.action === "removed" &&
        result.plant.wild &&
        !removedResources.has(String(id))
      ) {
        removedResources.add(String(id));
        survival.removed.push(id);
      }
      const dropped = links.dropCultivatedItems(at, result.drops);
      if (
        survival.cozyMode &&
        result.action === "felled" &&
        def.id === "frost_pine"
      ) {
        dropGroundItems(at, { pineNeedles: 1 });
      }
      if (result.action === "felled") {
        campActions?.fell(x, y);
        links.say("Tree felled. Hold to clear the stump.", "hit");
      } else if (result.plant.stump) {
        links.say(
          dropped
            ? "Stump cleared. Pick up the drops nearby."
            : "Stump cleared.",
          "hit",
        );
      } else {
        const receipt = dropped
          ? deps.costLabel(
              Object.fromEntries(
                Object.entries(result.drops).map(([id, count]) => [
                  deps.survivalStockKey(id),
                  count,
                ]),
              ),
            )
          : "";
        links.say(
          `Cleared ${def.name}.${receipt ? ` On the ground: ${receipt}.` : ""}`,
          "hit",
        );
      }
    }
    return true;
  }

  return { actPlant, actFertilize, actChopPlant };
}
