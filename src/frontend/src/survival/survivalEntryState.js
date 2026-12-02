// @ts-check
import { entryImports } from "./survivalEntryImports.js";

const {
  version,
  createSurvivalRainArt,
  readCrossModeUnlocks,
  hearth,
  createPlantRegistry,
  COAL_VEIN,
  buildBaseClassicWorld,
  createWeatherRenderer,
  createWeatherState,
  getWeatherModifiers,
  survivalRates,
  createSurvivalCatalogConfig,
  createContentRegistry,
} = entryImports;

/**
 * @param {import("./survivalEntryStages").SurvivalEntryAssembly} run
 * @returns {import("./survivalEntryStages").SurvivalEntrySurface}
 */
export function initializeSurvivalEntryState(run) {
  run.rates = survivalRates(run.tuning);

  run.crossModeUnlocks = readCrossModeUnlocks();

  run.weatherState = createWeatherState();

  run.weatherMods = getWeatherModifiers(run.weatherState);

  run.plantRegistry = createPlantRegistry();

  run.weatherRenderer = createWeatherRenderer(() => run.ambientQuality);

  run.rainArt = createSurvivalRainArt();

  run.$ = (id) => document.getElementById(id);

  /** @type {HTMLElement} */ (run.$("version")).textContent = `v${version}`;

  ({
    contentById: run.contentById,
    contentEntry: run.contentEntry,
    contentId: run.contentId,
    defineContent: run.defineContent,
    defineContentGroup: run.defineContentGroup,
  } = createContentRegistry(run.catalogDefinitions));

  const canvas = run.$("game");
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error("Survival requires a #game canvas");
  }
  run.ctx = canvas.getContext("2d");

  run.mini = /** @type {HTMLCanvasElement} */ (run.$("map")).getContext("2d");

  ({
    terrainContent: run.terrainContent,
    altars: run.altars,
    camp: run.camp,
    gate: run.gate,
    core: run.core,
    commissionBoard: run.commissionBoard,
    landmarks: run.landmarks,
    henId: run.henId,
    sheepId: run.sheepId,
    basicStock: run.basicStock,
    initialStock: run.initialStock,
    stockLabels: run.stockLabels,
    provisions: run.provisions,
    survivalStockKey: run.survivalStockKey,
    recipes: run.recipes,
    plans: run.plans,
    technologies: run.technologies,
    technologyBranches: run.technologyBranches,
    wateringCanId: run.wateringCanId,
    defaultQuickbar: run.defaultQuickbar,
    plotId: run.plotId,
    wheatCropId: run.wheatCropId,
  } = createSurvivalCatalogConfig({
    contentById: run.contentById,
    contentEntry: run.contentEntry,
    contentId: run.contentId,
    defineContent: run.defineContent,
    tuning: run.tuning,
    hearth,
    survivalRecipeData: run.survivalRecipeData,
    survivalRecipes: run.survivalRecipes,
    COAL_VEIN,
  }));

  run.world = buildBaseClassicWorld();

  run.baseWorld = run.world.map((row) => row.slice());

  run.well = run.defineContent("site", "well", { x: 10, y: 13 });

  run.mode = "survival";

  run.keys = new Set();

  run.player = undefined;

  run.enemies = [];

  run.drops = undefined;

  run.lit = undefined;

  run.phase = undefined;

  run.clock = undefined;

  run.elapsed = undefined;

  run.defeated = undefined;

  run.flash = undefined;

  run.tick = 0;

  run.last = 0;

  run.frameDt = 0;

  run.enemyProjectiles = [];

  run.enemyAoeZones = [];

  run.camera = { x: 0, y: 0 };

  run.muted = false;
  return { canvas, survivalCamp: run.camp };
}
