import { campActions } from "../adapters/campActions";
import { bundleMilestones } from "../core/bundleMilestoneSystem.ts";
import { wetWorkMultiplier } from "../core/survivalCouplingSystem.ts";
import {
  recordSacredLogging,
  trackedSacredTrees,
} from "../systems/myth/sacredTrees.ts";
import { modifier } from "../systems/omens/almanac.js";
import { inOriginalMap } from "../systems/survival/survivalBiomes.ts";
import { HARVEST_INTERVAL, TILL_INTERVAL, hash } from "./config.js";
import { createFarmWatering } from "./farmWatering.js";
import { createHarvestFeedback } from "./survivalHitFeedback.js";
import { terrainHarvestWork } from "./terrainHarvestWork.js";

export function createFarmTerrainTools(deps, actionState, links) {
  const {
    world,
    removedResources,
    plotId,
    wheatCropId,
    stockLabels,
    incrementObstacleVersion,
    invalidateMiniLayer,
    clearVisibleCells,
    invalidateEdge,
    groundTile,
    setMessage,
    sparks,
    actionAt,
    rockMaterial,
    oreTypes,
    harvestResource,
    dropGroundItems,
    miningPulse,
    getState,
    heldQuickItem,
  } = deps;
  const harvestFeedback = createHarvestFeedback(deps);
  function actAxe(survival, tick, x, y, id, at, type, s) {
    const press = actionState.pointerPress;
    const held = press?.held && press.cell === id;
    const previous = held && press.frostDenial;
    if (held) press.frostDenial = null;
    const resource = harvestResource(type);
    if (!resource) {
      links.say(
        "There are no trees, rocks or mineral veins to collect.",
        "denied",
      );
      return;
    }
    const isPick = resource.tool === "pick";
    const material = isPick ? rockMaterial(x, y, type) : null;
    const ore = material && oreTypes[material];
    const work = terrainHarvestWork(resource, type, material, s, heldQuickItem);
    if (!work.allowed) {
      const name = ore?.name ?? "This resource";
      const message =
        material === "frostOre"
          ? `${name}: carry a ${stockLabels.copperPick} or hold a ${stockLabels.vajra_rod}.`
          : `${name} needs a stronger tool.`;
      if (held && material === "frostOre") {
        press.frostDenial = message;
        if (previous === message) {
          setMessage(message);
          return;
        }
      }
      links.say(message, "denied");
      return;
    }
    const need = resource.hits;
    const hits = Math.min(
      need,
      (actionState.naturalHits.get(id) || 0) + work.workPerStrike,
    );
    actionState.nextWork =
      tick +
      (HARVEST_INTERVAL *
        work.timeMultiplier *
        wetWorkMultiplier(survival.survivalCondition)) /
        (bundleMilestones.perks(survival.bundleProgress).gather *
          (isPick ? modifier(survival, "LeyLine") : 1));
    actionAt("chop", at, work.tool);
    const completed = hits === need;
    harvestFeedback(at, type, material, completed);
    if (hits < need) {
      actionState.naturalHits.set(id, hits);
      setMessage(`${ore ? ore.name : resource.action} ${hits} / ${need}`);
      return true;
    }
    incrementObstacleVersion(x, y);
    if (inOriginalMap(x, y)) world[y][x] = groundTile(x, y);
    else removedResources.add(String(id));
    invalidateMiniLayer();
    invalidateEdge(x, y);
    survival.removed.push(id);
    actionState.naturalHits.delete(id);
    const loot = { [resource.product]: resource.count };
    if (type === 0) {
      const { dailyClock, plantRegistry } = getState();
      recordSacredLogging(
        survival,
        trackedSacredTrees(plantRegistry, survival.age),
        x,
        y,
        dailyClock.day,
      );
    }
    if (type === 0 && hash(x, y, survival.seed ?? 0) > 0.5) loot.seed = 1;
    if (type === 0 && survival.cozyMode) loot.pineNeedles = 1;
    if (ore) loot[material] = 1;
    dropGroundItems(at, loot);
    if (type === 0) campActions?.fell(x, y);
    if (ore) miningPulse?.();
    setMessage(
      `${Object.entries(loot)
        .map(([key, count]) => `${stockLabels[key]} ×${count}`)
        .join(", ")} dropped nearby. Move closer to pick it up.`,
    );
    return true;
  }

  function actHoe(cell, survival, tick, id, at) {
    const problem = links.tillingProblem(cell);
    if (problem) {
      links.say(problem, "denied");
      return;
    }
    actionState.nextWork = tick + TILL_INTERVAL;
    actionAt("dig", at, "hoe");
    sparks(at.x, at.y, "#a48364", 7, "dust");
    survival.plots[id] = {
      contentId: plotId,
      crop: null,
      growth: 0,
      water: 0,
    };
    invalidateMiniLayer();
    clearVisibleCells();
    links.say("Soil tilled. Tap the plot or press E to plant Seeds.", "grass");
    return true;
  }

  function actSeed(at, s, plot, plant) {
    if (!plot || plot.crop || plant || s.seed <= 0) {
      links.say(
        s.seed <= 0
          ? "No Seeds. Craft Seeds from Wheat in your pack, or harvest ripe wheat."
          : plot?.crop || plant
            ? "This plot is occupied. Choose an empty tilled plot."
            : "Hoe fertile grass before sowing Seeds here.",
        "denied",
      );
      return;
    }
    actionAt("reach", at, "hand");
    sparks(at.x, at.y - 1, "#bd8d5d", 4, "wood");
    s.seed--;
    plot.crop = wheatCropId;
    links.say(
      "Wheat planted. Use the Watering Can if the soil is dry.",
      "grass",
    );
    return true;
  }

  const actWater = createFarmWatering(deps, links);

  return { actAxe, actHoe, actSeed, actWater };
}
