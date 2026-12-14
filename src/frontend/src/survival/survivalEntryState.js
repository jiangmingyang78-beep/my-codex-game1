// @ts-check
import { isAudioMuted } from "../audio/audioRuntime";
import { entryImports } from "./survivalEntryImports.js";

const {
  version,
  loadDataFiles,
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

/** @param {import("./survivalEntryStages").SurvivalEntryAssembly} run */
export function prepareSurvivalEntryData(run) {
  const data = loadDataFiles();
  run.iceFishingLoot = data.iceFishingLoot;
  run.lore = data.lore;
  run.catalogDefinitions = data.survivalCatalog;
  run.survivalRecipes = data.survivalRecipes;
  run.survivalRecipeData = data.recipes;
  run.clearRaidPaths = () => {};
}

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

  Object.assign(run, createContentRegistry(run.catalogDefinitions));

  const canvas = run.$("game");
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error("Survival requires a #game canvas");
  }
  run.ctx = canvas.getContext("2d");
  run.mini = /** @type {HTMLCanvasElement} */ (run.$("map")).getContext("2d");

  Object.assign(
    run,
    createSurvivalCatalogConfig({
      contentById: run.contentById,
      contentEntry: run.contentEntry,
      contentId: run.contentId,
      defineContent: run.defineContent,
      tuning: run.tuning,
      hearth,
      survivalRecipeData: run.survivalRecipeData,
      survivalRecipes: run.survivalRecipes,
      COAL_VEIN,
    }),
  );

  run.world = buildBaseClassicWorld();
  run.baseWorld = run.world.map((row) => row.slice());
  run.well = run.defineContent("site", "well", { x: 10, y: 13 });
  Object.assign(run, {
    mode: "survival",
    keys: new Set(),
    player: undefined,
    enemies: [],
    drops: undefined,
    lit: undefined,
    phase: undefined,
    clock: undefined,
    elapsed: undefined,
    defeated: undefined,
    flash: undefined,
    tick: 0,
    last: 0,
    frameDt: 0,
    enemyProjectiles: [],
    enemyAoeZones: [],
    camera: { x: 0, y: 0 },
    muted: isAudioMuted(),
  });
  return { canvas, survivalCamp: run.camp };
}
