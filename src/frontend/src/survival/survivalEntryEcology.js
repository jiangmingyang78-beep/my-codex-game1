import { winterPhase } from "../systems/survival/rhythm.js";
import { createEcologyAndWildlife } from "./ecologyAndWildlife.js";

export function wireSurvivalEcology(
  run,
  oreSheet,
  rockSheet = /** @type {import("../game/textures/survivalRockArt").RockSheet | null} */ (
    null
  ),
) {
  // Readers destructure live state; only wildlife needs the phase.
  const state = {
    get mode() {
      return run.mode;
    },
    get player() {
      return run.player;
    },
    get survival() {
      return run.survival;
    },
    get enemies() {
      return run.enemies;
    },
    get seededWorld() {
      return run.seededWorld;
    },
    get plantRegistry() {
      return run.plantRegistry;
    },
    get survivalBaseTerrain() {
      return run.survivalBaseTerrain;
    },
    get survivalRoads() {
      return run.survivalRoads;
    },
    get tick() {
      return run.tick;
    },
    get weatherMods() {
      return run.weatherMods;
    },
    get phaseOfDay() {
      return winterPhase(run.dailyClock, run.survival.age % run.DAY_SECONDS);
    },
  };
  ({
    wildPlants: run.wildPlants,
    oreTypes: run.oreTypes,
    rockArt: run.rockArt,
    plantArt: run.plantArt,
    cultivatedPlantArt: run.cultivatedPlantArt,
    cultivatedPlantStages: run.cultivatedPlantStages,
    wildAnimalArt: run.wildAnimalArt,
    wildSpeciesById: run.wildSpeciesById,
    cultivatedAt: run.cultivatedAt,
    canMatureSurvivalPlant: run.canMatureSurvivalPlant,
    seedNearbyPlants: run.seedNearbyPlants,
    ecologyBiome: run.ecologyBiome,
    habitatSummary: run.habitatSummary,
    wildPlantAt: run.wildPlantAt,
    veinAt: run.veinAt,
    rockMaterial: run.rockMaterial,
    updateWildlife: run.updateWildlife,
    tendWildAnimal: run.tendWildAnimal,
    harvestResource: run.harvestResource,
    harvestable: run.harvestable,
    dropGroundItems: run.dropGroundItems,
    updatePickupBar: run.updatePickupBar,
    collectGroundItems: run.collectGroundItems,
    getWildlife: run.getWildlife,
    setWildlife: run.setWildlife,
    clearWildlifeSector: run.clearWildlifeSector,
    resetEcologyState: run.resetEcologyState,
    getDropMotion: run.getDropMotion,
    clearPickupNotices: run.clearPickupNotices,
  } = createEcologyAndWildlife({
    $: run.$,
    camp: run.camp,
    terrainContent: run.terrainContent,
    oreSheet,
    rockSheet,
    stockLabels: run.stockLabels,
    removedResources: run.removedResources,
    tuning: run.tuning,
    defineContentGroup: run.defineContentGroup,
    getState: () => state,
    incrementObstacleVersion: () => {
      run.obstacleVersion++;
    },
    validCell: (x, y) => run.validCell(x, y),
    clearAt: (x, y, r) => run.clearAt(x, y, r),
    containsTile: (x, y) => run.containsTile(x, y),
    terrainTile: (x, y) => run.terrainTile(x, y),
    biomeAt: (x, y) => run.biomeAt(x, y),
    survivalChunk: (x, y) => run.survivalChunk(x, y),
    isSurvivalNearWater: (x, y) => run.isSurvivalNearWater(x, y),
    getSurvivalTerrainTag: (x, y, nearWater) =>
      run.getSurvivalTerrainTag(x, y, nearWater),
    worldCell: (actor) => run.worldCell(actor),
    featureAt: (cell) => run.featureAt(cell),
    cellOverlaps: (entity, at) => run.cellOverlaps(entity, at),
    clearVisibleCells: () => run.clearVisibleCells(),
    heldQuickItem: () => run.heldQuickItem(),
    say: (...args) => run.say(...args),
    sparks: (...args) => run.sparks(...args),
    sound: (...args) => run.sound(...args),
    spawnView: () => run.spawnView(),
  }));
}
