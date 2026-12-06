import {
  createEcologyContent,
  createEcologyQueries,
} from "./ecologyContent.js";
import { createEcologyGroundItems } from "./ecologyGroundItems.js";
import { createEcologyPlantSeeding } from "./ecologyPlantSeeding.js";
import { createEcologyWildlife } from "./ecologyWildlife.js";

export function createEcologyAndWildlife(deps) {
  const content = createEcologyContent(deps);
  const queries = createEcologyQueries(deps, content);
  const plants = createEcologyPlantSeeding(deps, queries, (actor, at) =>
    deps.cellOverlaps(actor, at),
  );
  const ground = createEcologyGroundItems(deps, content.terrainResources);
  const animals = createEcologyWildlife(
    deps,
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
