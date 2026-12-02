import { version } from "../../package.json";
import { loadDataFiles } from "../core/gameData.ts";
import { toVfxEvent } from "../core/vfxBridge.ts";
import { createWeatherRenderer } from "../game/atmosphere/weatherRenderer.ts";
import { playContextSfx } from "../game/audio/sfx.ts";
import { SurvivalWind } from "../game/audio/survivalWind.ts";
import { loadWorldTuning } from "../game/dev/worldTuningHotReload.ts";
import { breadcrumb, setSnapshotReader } from "../game/diagnostics/report.ts";
import { JuiceBus } from "../game/feedback/juiceBus.ts";
import { createSurvivalRainArt } from "../game/textures/survivalRainArt.ts";
import { createCampfireToastManager } from "../game/ui/toastCampfire.ts";
import { ElementMarks } from "../game/world/ElementMarks.ts";
import { SurvivalEntityViews } from "../game/world/SurvivalEntityViews.ts";
import { readCrossModeUnlocks } from "../shared/metaUnlocks.js";
import { createSurvivalSeedEnemy } from "../shared/monsterCatalog.js";
import { chillSpeed, tickExposure } from "../systems/buffs.ts";
import { insideFireCircle } from "../systems/campCircle.ts";
import {
  MobPool,
  shouldDespawn,
  spawnRadii,
} from "../systems/combat/spawnRules.ts";
import {
  readWinterNeeds,
  tickWinterNeeds,
  winterMovementMultiplier,
} from "../systems/survival.ts";
import {
  campProjectEffects,
  hearth,
  tickHearth,
} from "../systems/survival/campProjects.ts";
import { tickCampfireEvent } from "../systems/survival/campfireEvents.ts";
import { generateLegacyTerrain } from "../systems/survival/legacySurvivalGen.ts";
import {
  raidForecast,
  scheduleRaid,
} from "../systems/survival/nightForecast.ts";
import {
  createPlantRegistry,
  deserializePlants,
  getPlantDef,
  isPlantSolidAt,
  tickPlants,
} from "../systems/survival/plantSystem.ts";
import { winter, winterDay, winterPhase } from "../systems/survival/rhythm.js";
import {
  CHUNK_RADIUS,
  CHUNK_SIZE,
  COAL_VEIN,
  SURVIVAL_BIOMES as biomes,
  survivalCellCoordinates as cellCoordinates,
  survivalCellKey as cellKey,
  inOriginalMap,
  insideSurvivalCamp as insideCamp,
  solidSurvivalTerrain as solidTerrain,
} from "../systems/survival/survivalBiomes.ts";
import {
  applyClassicSurvivalTerrain,
  buildBaseClassicWorld,
  carveCampPassages,
  createSurvivalWorld,
  generateSurvivalTerrain as generateCoreSurvivalTerrain,
} from "../systems/survival/survivalWorldGen.ts";
import {
  createWeatherState,
  deserializeWeather,
  getWeatherModifiers,
  shelterWindLevel,
  tickWeather,
} from "../systems/survival/weatherSystem.ts";
import { survivalRates } from "../systems/survivalOverrides.js";
import { SURVIVAL_PRESETS } from "../systems/survivalTuning.ts";
import {
  ElementGrid,
  elementalRules,
  neighbors,
} from "../systems/world/elementGrid.ts";
import { LightGrid } from "../systems/world/lightGrid.ts";
import { WorldContext } from "../systems/world/worldContext.ts";
import { supportsSnowFootprint } from "../systems/world/worldTypes.ts";
import { createAdventureGear } from "./adventureGear.js";
import { createSurvivalAudio } from "./audio.js";
import { createCampActivities } from "./campActivities.js";
import { createCampTechAndCraft } from "./campTechAndCraft.js";
import { createSurvivalCombat } from "./combat.js";
import {
  MAX_HP,
  SIZE,
  WATER_CAPACITY,
  clamp,
  createSurvivalCatalogConfig,
  dayStages,
  distance,
  point,
} from "./config.js";
import { createContentRegistry } from "./contentRegistry.js";
import { createEcologyAndWildlife } from "./ecologyAndWildlife.js";
import { createFarmingAndActions } from "./farmingAndActions.js";
import { bindSurvivalInputs } from "./inputBindings.js";
import { createSurvivalLighting } from "./lighting.js";
import { createMinimapAndHud } from "./minimapAndHud.js";
import { PT, createSurvivalParticles } from "./particles.js";
import { createRaidsAndEncounters } from "./raidsAndEncounters.js";
import { createSurvivalRenderer } from "./renderer.js";
import { createSurvivalSave } from "./save.js";
import { createTerrainSprites } from "./terrainSprites.js";
import { createTimeAndWeather } from "./timeAndWeather.js";
import { createWorldMap } from "./worldMap.js";

export const entryImports = {
  version,
  loadDataFiles,
  toVfxEvent,
  playContextSfx,
  SurvivalWind,
  breadcrumb,
  setSnapshotReader,
  JuiceBus,
  createSurvivalRainArt,
  createCampfireToastManager,
  ElementMarks,
  SurvivalEntityViews,
  readCrossModeUnlocks,
  createSurvivalSeedEnemy,
  chillSpeed,
  tickExposure,
  insideFireCircle,
  MobPool,
  shouldDespawn,
  spawnRadii,
  readWinterNeeds,
  tickWinterNeeds,
  winterMovementMultiplier,
  campProjectEffects,
  hearth,
  tickHearth,
  tickCampfireEvent,
  generateLegacyTerrain,
  raidForecast,
  scheduleRaid,
  createPlantRegistry,
  deserializePlants,
  getPlantDef,
  isPlantSolidAt,
  tickPlants,
  winter,
  winterDay,
  winterPhase,
  CHUNK_RADIUS,
  CHUNK_SIZE,
  COAL_VEIN,
  biomes,
  cellCoordinates,
  cellKey,
  inOriginalMap,
  insideCamp,
  solidTerrain,
  applyClassicSurvivalTerrain,
  buildBaseClassicWorld,
  carveCampPassages,
  createSurvivalWorld,
  generateCoreSurvivalTerrain,
  createWeatherRenderer,
  createWeatherState,
  deserializeWeather,
  getWeatherModifiers,
  shelterWindLevel,
  tickWeather,
  survivalRates,
  SURVIVAL_PRESETS,
  loadWorldTuning,
  ElementGrid,
  elementalRules,
  neighbors,
  LightGrid,
  WorldContext,
  supportsSnowFootprint,
  createAdventureGear,
  createSurvivalAudio,
  createCampActivities,
  createCampTechAndCraft,
  createSurvivalCombat,
  MAX_HP,
  SIZE,
  WATER_CAPACITY,
  clamp,
  createSurvivalCatalogConfig,
  dayStages,
  distance,
  point,
  createContentRegistry,
  createEcologyAndWildlife,
  createFarmingAndActions,
  bindSurvivalInputs,
  createSurvivalLighting,
  createMinimapAndHud,
  PT,
  createSurvivalParticles,
  createRaidsAndEncounters,
  createSurvivalRenderer,
  createSurvivalSave,
  createTerrainSprites,
  createTimeAndWeather,
  createWorldMap,
};
