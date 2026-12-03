import { bundleMilestones } from "../core/bundleMilestoneSystem.ts";
import {
  assessHarvest,
  mineralAttributes,
  survivalTileAttributes,
} from "../core/elementAttributes.ts";
import { wetWorkMultiplier } from "../core/survivalCouplingSystem.ts";
import {
  recordSacredLogging,
  trackedSacredTrees,
} from "../systems/myth/sacredTrees.ts";
import { modifier } from "../systems/omens/almanac.js";
import {
  ripeCrop,
  waterFarmPlot,
  waterPlantAt,
} from "../systems/survival/plantSystem.ts";
import { inOriginalMap } from "../systems/survival/survivalBiomes.ts";
import {
  HARVEST_INTERVAL,
  TILL_INTERVAL,
  WATER_CAPACITY,
  hash,
} from "./config.js";

export function createFarmTerrainTools(deps, actionState, links) {
  const {
    getWell,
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
    sound,
    sparks,
    impact,
    actionAt,
    layRaidIce,
    rockMaterial,
    oreTypes,
    rockArt,
    harvestResource,
    dropGroundItems,
    miningPulse,
    getState,
  } = deps;
  function actAxe(survival, tick, x, y, id, at, type, s) {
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
    const upgraded = isPick && s.copperPick > 0;
    const tool = upgraded ? "copperPick" : resource.tool;
    const work = assessHarvest(
      tool,
      material ? mineralAttributes(material) : survivalTileAttributes(type),
    );
    if (!work.allowed) {
      links.say(
        `${ore?.name ?? "This resource"} needs a stronger tool.`,
        "denied",
      );
      return;
    }
    const need = resource.hits;
    const hits = Math.min(
      need,
      (actionState.naturalHits.get(id) || 0) + (upgraded ? 2 : 1),
    );
    actionState.nextWork =
      tick +
      (HARVEST_INTERVAL *
        work.timeMultiplier *
        wetWorkMultiplier(survival.survivalCondition)) /
        (bundleMilestones.perks(survival.bundleProgress).gather *
          (isPick ? modifier(survival, "LeyLine") : 1));
    actionAt("chop", at, tool);
    const completed = hits === need;
    const chips = material
      ? rockArt.chipColor(completed ? material : "stone")
      : "#d4a776";
    sparks(
      at.x,
      at.y - 2,
      chips,
      completed ? 15 : 8,
      material ? "stone" : "wood",
    );
    const cue =
      type === 0
        ? "hit"
        : completed && material === "copper"
          ? "copperBreak"
          : "stone";
    sound(cue);
    impact("strike", at.x, at.y, 0, 0);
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
    if (ore) miningPulse?.();
    setMessage(
      `${Object.keys(loot)
        .map((key) => stockLabels[key])
        .join(", ")} dropped nearby. Move closer to pick it up.`,
    );
    return true;
  }

  function actHoe(cell, survival, tick, id, at) {
    if (!links.tillable(cell)) {
      links.say("Find an unoccupied fertile ground to reclaim.", "denied");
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
          ? "Seeds are out. Seeds are available for wheat harvest."
          : "Seeds are to be planted in empty land.",
        "denied",
      );
      return;
    }
    actionAt("reach", at, "hand");
    sparks(at.x, at.y - 1, "#bd8d5d", 4, "wood");
    s.seed--;
    plot.crop = wheatCropId;
    links.say("Sowing. Watering starts growing.", "grass");
    return true;
  }

  function actWater(cell, plantRegistry, x, y, at, type, s, plot, plant) {
    if (type === 5 || links.sameTile(cell, getWell())) {
      actionAt("reach", at, "can");
      s.water = WATER_CAPACITY;
      links.say("The canteen is full.", "heal");
      return true;
    }
    if (plant) {
      if (s.water <= 0) {
        links.say(
          "The kettle is empty. Water is loaded at wells or by the pool.",
          "denied",
        );
        return;
      }
      if (!waterPlantAt(plantRegistry, x, y)) {
        links.say(
          plant.stage === 2
            ? "This plant does not need water."
            : "The soil is already wet.",
          "denied",
        );
        return;
      }
      s.water--;
      actionAt("pour", at, "can");
      sparks(at.x, at.y - 2, "#87cbd3", 8, "water");
      links.say(
        "Water has been poured, and the plant will keep the radiance.",
        "frost",
      );
      return true;
    }
    if (!plot && s.water > 0 && layRaidIce(cell)) {
      s.water--;
      actionAt("pour", at, "can");
      sparks(at.x, at.y - 2, "#a6e2f2", 8, "water");
      links.say(
        "Thin ice laid. The approach will stay slippery through tonight.",
        "frost",
      );
      return true;
    }
    if (!plot?.crop || s.water <= 0) {
      links.say(
        s.water <= 0
          ? "The kettle is empty. Water is loaded at wells or by the pool."
          : "First, we plant in the fields.",
        "denied",
      );
      return;
    }
    if (!waterFarmPlot(plot)) {
      links.say(
        ripeCrop(plot)
          ? "Wheat is mature and harvestable."
          : "The soil is already wet.",
      );
      return;
    }
    actionAt("pour", at, "can");
    s.water--;
    sparks(at.x, at.y - 2, "#87cbd3", 10, "water");
    links.say(
      "Watered wheat. It grows in daylight while the soil is moist.",
      "frost",
    );
    return true;
  }

  return { actAxe, actHoe, actSeed, actWater };
}
