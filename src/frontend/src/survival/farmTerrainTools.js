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
import { inOriginalMap } from "../systems/survival/survivalBiomes.ts";
import { HARVEST_INTERVAL, TILL_INTERVAL, hash } from "./config.js";
import { createFarmWatering } from "./farmWatering.js";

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
    sound,
    sparks,
    impact,
    actionAt,
    rockMaterial,
    oreTypes,
    rockArt,
    harvestResource,
    dropGroundItems,
    miningPulse,
    getState,
    heldQuickItem,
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
    const vajra =
      isPick && s.vajra_rod > 0 && heldQuickItem()?.key === "vajra_rod";
    const upgraded = isPick && (s.copperPick > 0 || vajra);
    const tool = upgraded ? "copperPick" : resource.tool;
    const work = assessHarvest(
      tool,
      material ? mineralAttributes(material) : survivalTileAttributes(type),
    );
    if (!work.allowed && !vajra) {
      const name = ore?.name ?? "This resource";
      const message =
        material === "frostOre"
          ? `${name}: carry a ${stockLabels.copperPick} or hold a ${stockLabels.vajra_rod}.`
          : `${name} needs a stronger tool.`;
      links.say(message, "denied");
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
      `${Object.entries(loot)
        .map(([key, count]) => `${stockLabels[key]} ×${count}`)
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
    links.say(
      "Wheat planted. Use the Watering Can if the soil is dry.",
      "grass",
    );
    return true;
  }

  const actWater = createFarmWatering(deps, links);

  return { actAxe, actHoe, actSeed, actWater };
}
