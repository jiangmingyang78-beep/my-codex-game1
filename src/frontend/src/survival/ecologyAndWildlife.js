import { createEcologyContent } from "./ecologyContent.js";
import { createEcologyGroundItems } from "./ecologyGroundItems.js";
import { createEcologyPlantSeeding } from "./ecologyPlantSeeding.js";
import { createEcologyQueries } from "./ecologyQueries.js";
import { createEcologyWildlife } from "./ecologyWildlife.js";

export function createEcologyAndWildlife(deps) {
  const bindings = {};
  for (const key of [
    "$",
    "camp",
    "terrainContent",
    "oreSheet",
    "rockSheet",
    "stockLabels",
    "removedResources",
    "tuning",
    "defineContentGroup",
    "getState",
    "incrementObstacleVersion",
    "validCell",
    "clearAt",
    "containsTile",
    "terrainTile",
    "biomeAt",
    "survivalChunk",
    "isSurvivalNearWater",
    "getSurvivalTerrainTag",
    "worldCell",
    "featureAt",
    "clearVisibleCells",
    "heldQuickItem",
    "say",
    "sparks",
    "sound",
    "spawnView",
  ]) {
    bindings[key] = deps[key];
  }
  const content = createEcologyContent(bindings);
  const queries = createEcologyQueries(bindings, content);
  const plants = createEcologyPlantSeeding(bindings, queries, (actor, at) =>
    deps.cellOverlaps(actor, at),
  );
  const ground = createEcologyGroundItems(bindings, content.terrainResources);
  const animals = createEcologyWildlife(
    bindings,
    content,
    queries,
    ground.dropGroundItems,
  );
  function resetEcologyState() {
    plants.resetPlants();
    animals.setWildlife([]);
    animals.clearWildlifeSector();
  }
  return {
    ...content,
    cultivatedAt: queries.cultivatedAt,
    canMatureSurvivalPlant: plants.canMatureSurvivalPlant,
    seedPlantChunk: plants.seedPlantChunk,
    seedNearbyPlants: plants.seedNearbyPlants,
    ecologyBiome: queries.ecologyBiome,
    habitatSummary: queries.habitatSummary,
    wildPlantAt: queries.wildPlantAt,
    veinAt: queries.veinAt,
    rockMaterial: queries.rockMaterial,
    wildlifeGround: animals.wildlifeGround,
    updateWildlife: animals.updateWildlife,
    tendWildAnimal: animals.tendWildAnimal,
    harvestResource: ground.harvestResource,
    harvestable: ground.harvestable,
    dropGroundItems: ground.dropGroundItems,
    paintPickupBar: ground.paintPickupBar,
    updatePickupBar: ground.updatePickupBar,
    collectGroundItems: ground.collectGroundItems,
    getWildlife: animals.getWildlife,
    setWildlife: animals.setWildlife,
    clearWildlifeSector: animals.clearWildlifeSector,
    resetEcologyState,
    getDropMotion: ground.getDropMotion,
    clearPickupNotices: ground.clearPickupNotices,
  };
}
