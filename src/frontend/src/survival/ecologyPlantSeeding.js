import {
  canPlantAt,
  getPlantDef,
  isPlantSolidAt,
  isPristineWildPlant,
  spawnPlant,
  tileKey,
} from "../systems/survival/plantSystem.ts";
import {
  CHUNK_RADIUS,
  CHUNK_SIZE,
  SURVIVAL_BIOMES as biomes,
  survivalCellKey as cellKey,
  insideSurvivalCamp as insideCamp,
  NATURAL_FLORA as naturalFlora,
  solidSurvivalTerrain as solidTerrain,
} from "../systems/survival/survivalBiomes.ts";
import { seededValue } from "../systems/survival/survivalNoise.ts";
import { FEATURE } from "../systems/survival/survivalPasses.ts";
import { SIZE, point } from "./config.js";

export function createEcologyPlantSeeding(
  deps,
  { cultivatedAt, ecologyBiome },
  cellOverlaps,
) {
  const {
    getState,
    incrementObstacleVersion,
    validCell,
    camp,
    terrainTile,
    removedResources,
    featureAt,
    isSurvivalNearWater,
    getSurvivalTerrainTag,
  } = deps;
  let activePlantChunk = null;
  const seededPlantChunks = new Set();

  function canMatureSurvivalPlant(plant) {
    const { player, survival, enemies } = getState();
    const at = point(plant.tx, plant.ty);
    const allowed =
      !cellOverlaps(player, at) &&
      !survival.animals.some((animal) => cellOverlaps(animal, at)) &&
      !enemies.some((enemy) => enemy.hp > 0 && cellOverlaps(enemy, at));
    if (allowed) incrementObstacleVersion();
    return allowed;
  }

  function seedPlantChunk(cx, cy) {
    const { survival, seededWorld, plantRegistry, survivalRoads } = getState();
    const seed = survival.seed ?? 0;
    for (let y = cy * CHUNK_SIZE; y < (cy + 1) * CHUNK_SIZE; y++) {
      for (let x = cx * CHUNK_SIZE; x < (cx + 1) * CHUNK_SIZE; x++) {
        if (!validCell(x, y)) continue;
        if (seededWorld) {
          if (seededWorld.getTileMeta(x, y).feature !== FEATURE.flora) continue;
        } else if (
          x === camp.x ||
          y === camp.y ||
          seededValue(seed, x, y, 94) > 0.045
        ) {
          continue;
        }
        const id = cellKey(x, y);
        const tile = terrainTile(x, y);
        if (
          tile === 2 ||
          solidTerrain(tile) ||
          survivalRoads.has(id) ||
          removedResources.has(String(id)) ||
          survival.plots[id] ||
          survival.builds[id] ||
          cultivatedAt(x, y) ||
          featureAt({ x, y }) ||
          (!seededWorld &&
            !insideCamp(x, y) &&
            seededValue(seed, x, y, 41) < 0.09)
        ) {
          continue;
        }
        const nearWater = isSurvivalNearWater(x, y);
        const terrain = getSurvivalTerrainTag(x, y, nearWater);
        const flora = naturalFlora[biomes.indexOf(ecologyBiome(x, y))];
        const first = Math.floor(seededValue(seed, x, y, 95) * flora.length);
        for (let i = 0; i < flora.length; i++) {
          const plantId = flora[(first + i) % flora.length];
          if (!canPlantAt(plantRegistry, x, y, plantId, terrain, nearWater)) {
            continue;
          }
          if (
            getPlantDef(plantId).solid &&
            !canMatureSurvivalPlant({ tx: x, ty: y })
          ) {
            continue;
          }
          incrementObstacleVersion();
          spawnPlant(plantRegistry, plantId, x, y, { stage: 2, wild: true });
          break;
        }
      }
    }
  }

  function seedNearbyPlants() {
    const { player, plantRegistry } = getState();
    const cx = Math.floor(player.x / (SIZE * CHUNK_SIZE));
    const cy = Math.floor(player.y / (SIZE * CHUNK_SIZE));
    const key = tileKey(cx, cy);
    if (key === activePlantChunk) return;
    activePlantChunk = key;
    const far = (x, y) =>
      Math.abs(x - cx) > CHUNK_RADIUS || Math.abs(y - cy) > CHUNK_RADIUS;
    for (const chunk of seededPlantChunks) {
      if (far(...chunk.split(",").map(Number))) seededPlantChunks.delete(chunk);
    }
    for (const plant of plantRegistry.values()) {
      if (
        isPristineWildPlant(plant) &&
        far(
          Math.floor(plant.tx / CHUNK_SIZE),
          Math.floor(plant.ty / CHUNK_SIZE),
        )
      ) {
        if (isPlantSolidAt(plantRegistry, plant.tx, plant.ty)) {
          incrementObstacleVersion();
        }
      }
      plantRegistry.delete(plant.key);
    }
    for (let y = cy - CHUNK_RADIUS; y <= cy + CHUNK_RADIUS; y++) {
      for (let x = cx - CHUNK_RADIUS; x <= cx + CHUNK_RADIUS; x++) {
        const chunk = tileKey(x, y);
        if (seededPlantChunks.has(chunk)) continue;
        seededPlantChunks.add(chunk);
        seedPlantChunk(x, y);
      }
    }
  }

  function resetPlants() {
    activePlantChunk = null;
    seededPlantChunks.clear();
  }

  return {
    canMatureSurvivalPlant,
    seedPlantChunk,
    seedNearbyPlants,
    resetPlants,
  };
}
