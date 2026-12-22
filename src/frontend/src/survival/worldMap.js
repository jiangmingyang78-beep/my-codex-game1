import { survivalFireNodes } from "../game/world/CampFires.ts";
import { hearthRadiusPx } from "../systems/survival/campProjects.ts";
import { frontierHabitat } from "../systems/survival/frontierEcology.ts";
import { getOrCreateSurvivalChunk } from "../systems/survival/legacySurvivalGen.ts";
import {
  CHUNK_RADIUS,
  CHUNK_SIZE,
  WORLD_MAX,
  WORLD_MIN,
  SURVIVAL_BIOMES as biomes,
  survivalCellCoordinates as cellCoordinates,
  survivalCellKey as cellKey,
  inOriginalMap,
  originalPlayableCell,
} from "../systems/survival/survivalBiomes.ts";
import { chunkCellIndex } from "../systems/survival/survivalNoise.ts";
import { coldCampApproach } from "../systems/survival/weatherSystem.ts";
import { SIZE, buildLightRadius, distance, point } from "./config.js";
import { terrainOverride } from "./worldGridPersistence.js";

const ecologyTiles = [1, 2, 3, 4, 7];
// Horizontal reach of the radius-two circle at dy = -2, -1, 0, 1, 2.
const waterScanReach = [0, 1, 2, 1, 0];
const chunkSpan = SIZE * CHUNK_SIZE;

const inGeneratedMap = (x, y) =>
  x >= WORLD_MIN && x < WORLD_MAX && y >= WORLD_MIN && y < WORLD_MAX;

export const tilePoint = (id) => point(...cellCoordinates(id));

export function createWorldMap({
  mode,
  camp,
  world,
  chunks,
  removedResources,
  getState,
  ecologyBiome,
  campProjectDone,
  survivalViews,
}) {
  const isSurvival = mode === "survival";
  let activeChunk = null;
  let heatSourcesCache = null;

  function containsTile(x, y) {
    return isSurvival ? inGeneratedMap(x, y) : inOriginalMap(x, y);
  }

  function validCell(x, y) {
    return isSurvival ? inGeneratedMap(x, y) : originalPlayableCell(x, y);
  }

  const canReadGeneratedTile = (survival, x, y) =>
    isSurvival && survival && inGeneratedMap(x, y);

  function biomeAt(x, y) {
    const { survival, biomeGrid } = getState();
    if (inOriginalMap(x, y)) return biomes[biomeGrid?.[y]?.[x]];
    if (!canReadGeneratedTile(survival, x, y)) return undefined;
    const chunk = survivalChunk(x, y);
    const index = chunkCellIndex(chunk, x, y);
    return biomes[chunk.regions[index]];
  }

  const groundTile = (x, y) => biomeAt(x, y)?.floor ?? 1;

  const survivalChunk = (tx, ty) => {
    const { survival, seededWorld, tuning } = getState();
    return (
      seededWorld?.getChunk(
        Math.floor(tx / CHUNK_SIZE),
        Math.floor(ty / CHUNK_SIZE),
      ) ??
      getOrCreateSurvivalChunk(
        chunks,
        tx,
        ty,
        survival.seed ?? 0,
        tuning.resourceDensity,
        camp,
      )
    );
  };

  function unloadDistantChunks() {
    if (!isSurvival) return;
    const { player, seededWorld } = getState();
    if (seededWorld) return;
    const x = Math.floor(player.x / chunkSpan);
    const y = Math.floor(player.y / chunkSpan);
    if (activeChunk?.x === x && activeChunk.y === y) return;
    activeChunk = { x, y };
    for (const [key, chunk] of chunks) {
      if (
        Math.abs(chunk.x - x) > CHUNK_RADIUS ||
        Math.abs(chunk.y - y) > CHUNK_RADIUS
      )
        chunks.delete(key);
    }
  }

  function terrainTile(x, y) {
    const { survival } = getState();
    if (inOriginalMap(x, y)) return world[y][x];
    if (!canReadGeneratedTile(survival, x, y)) return 0;
    return readTerrain(survival, survivalChunk(x, y), x, y);
  }

  function peekTerrainTile(x, y) {
    const { survival, seededWorld } = getState();
    if (inOriginalMap(x, y)) return world[y][x];
    if (!canReadGeneratedTile(survival, x, y)) return;
    const chunk = seededWorld?.peekChunk(
      Math.floor(x / CHUNK_SIZE),
      Math.floor(y / CHUNK_SIZE),
    );
    if (chunk) return readTerrain(survival, chunk, x, y);
  }

  function readTerrain(survival, chunk, x, y) {
    const i = chunkCellIndex(chunk, x, y);
    const id = cellKey(x, y);
    return removedResources.has(String(id))
      ? (terrainOverride(survival, id) ?? biomes[chunk.regions[i]].floor)
      : chunk.terrain[i];
  }

  function isSurvivalNearWater(tx, ty) {
    for (let dy = -2; dy <= 2; dy++) {
      const reach = waterScanReach[dy + 2];
      for (let dx = reach === 0 ? 0 : -reach; dx <= reach; dx++) {
        if (terrainTile(tx + dx, ty + dy) === 5) return true;
      }
    }
    return false;
  }

  function getSurvivalTerrainTag(
    tx,
    ty,
    nearWater = isSurvivalNearWater(tx, ty),
  ) {
    const { survival } = getState();
    const tile = terrainTile(tx, ty);
    if (!ecologyTiles.includes(tile)) return null;
    if (survival.plots[cellKey(tx, ty)]) return "farmland";
    const biome = ecologyBiome(tx, ty);
    const habitat = frontierHabitat(biomes.indexOf(biome));
    if (habitat)
      return habitat.ground === "swamp" && !nearWater ? "soil" : habitat.ground;
    if (biome === biomes[2]) return "swamp";
    if (biome === biomes[8]) return nearWater ? "swamp" : "soil";
    if (nearWater) return "shore";
    if (biome === biomes[4] || tile === 4) return "snow";
    if (biome === biomes[3] || biome === biomes[6]) return "ash";
    return tile === 3 ||
      tile === 7 ||
      biome === biomes[1] ||
      biome === biomes[5]
      ? "soil"
      : "grass";
  }

  function survivalHeatSources() {
    if (heatSourcesCache) return heatSourcesCache;
    const { survival } = getState();
    heatSourcesCache = survivalFireNodes(
      point(camp.x, camp.y),
      SIZE,
      survival.fuel > 0,
      campProjectDone("windHearth"),
      campProjectDone("watchPyre"),
    );
    for (const [id, kind] of Object.entries(survival.builds)) {
      const radius = buildLightRadius[kind];
      if (radius) heatSourcesCache.push({ ...tilePoint(id), radius });
    }
    return heatSourcesCache;
  }

  function mainCampCircle() {
    const { survival, weatherMods } = getState();
    return {
      ...point(camp.x, camp.y),
      radius: Math.round(
        hearthRadiusPx(
          survival.fuel > 0,
          campProjectDone("windHearth"),
          weatherMods.lightRadiusMult,
        ),
      ),
    };
  }

  function updateCampShelter(dt, night, showEntry = true) {
    const { survival, player, weatherMods } = getState();
    const center = mainCampCircle();
    const protectedFromCold =
      survival.warmUntil > survival.age ||
      (night &&
        !weatherMods.blizzard &&
        survivalHeatSources().some(
          (source) =>
            (source.x !== center.x || source.y !== center.y) &&
            distance(player, source) <= source.radius,
        ));
    const cold = coldCampApproach(
      weatherMods.blizzard,
      night,
      protectedFromCold,
    );
    survivalViews.syncShelter(
      player,
      center,
      cold,
      survival.age,
      dt,
      showEntry,
    );
  }

  return {
    containsTile,
    validCell,
    biomeAt,
    groundTile,
    survivalChunk,
    unloadDistantChunks,
    terrainTile,
    peekTerrainTile,
    isSurvivalNearWater,
    getSurvivalTerrainTag,
    survivalHeatSources,
    invalidateHeatSources: () => {
      heatSourcesCache = null;
    },
    resetActiveChunk: () => {
      activeChunk = null;
    },
    mainCampCircle,
    updateCampShelter,
  };
}
