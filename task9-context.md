This file is a merged representation of a subset of the codebase, containing specifically included files, combined into a single document by Repomix.

<file_summary>
This section contains a summary of this file.

<purpose>
This file contains a packed representation of a subset of the repository's contents that is considered the most important context.
It is designed to be easily consumable by AI systems for analysis, code review,
or other automated processes.
</purpose>

<file_format>
The content is organized as follows:
1. This summary section
2. Repository information
3. Directory structure
4. Repository files (if enabled)
5. Multiple file entries, each consisting of:
  - File path as an attribute
  - Full contents of the file
</file_format>

<usage_guidelines>
- This file should be treated as read-only. Any changes should be made to the
  original repository files, not this packed version.
- When processing this file, use the file path to distinguish
  between different files in the repository.
- Be aware that this file may contain sensitive information. Handle it with
  the same level of security as you would the original repository.
</usage_guidelines>

<notes>
- Some files may have been excluded based on .gitignore rules and Repomix's configuration
- Binary files are not included in this packed representation. Please refer to the Repository Structure section for a complete list of file paths, including binary files
- Only files matching these patterns are included: src/frontend/tsconfig.json, src/frontend/src/survival/main.js, src/frontend/src/survival/survivalEntryState.js, src/frontend/src/survival/survivalEntrySession.js, src/frontend/src/survival/survivalEntryWorld.js, src/frontend/src/survival/survivalEntryCombat.js, src/frontend/src/survival/survivalEntryFarming.js, src/frontend/src/survival/survivalEntryRenderer.js, src/frontend/src/survival/survivalEntryLaunch.js
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)
</notes>

</file_summary>

<directory_structure>
src/
  frontend/
    src/
      survival/
        main.js
        survivalEntryCombat.js
        survivalEntryFarming.js
        survivalEntryLaunch.js
        survivalEntryRenderer.js
        survivalEntrySession.js
        survivalEntryState.js
        survivalEntryWorld.js
    tsconfig.json
</directory_structure>

<files>
This section contains the contents of the repository's files.

<file path="src/frontend/src/survival/survivalEntryCombat.js">
import { entryImports } from "./survivalEntryImports.js";

const { createSurvivalCombat } = entryImports;

export function wireSurvivalCombat(run) {
  ({
    clearCombatPath: run.clearCombatPath,
    automaticAttack: run.automaticAttack,
    attack: run.attack,
    target: run.target,
    interact: run.interact,
    updateEnemyThreats: run.updateEnemyThreats,
    clearNightThreats: run.clearNightThreats,
    releaseRaidProjectiles: run.releaseRaidProjectiles,
    enemyUpdate: run.enemyUpdate,
    zoneAt: run.zoneAt,
    attackable: run.attackable,
    shieldRaised: run.shieldRaised,
    advanceArrows: run.advanceArrows,
    drawArrows: run.drawArrows,
  } = createSurvivalCombat({
    camp: run.camp,
    altars: run.altars,
    gate: run.gate,
    core: run.core,
    commissionBoard: run.commissionBoard,
    landmarks: run.landmarks,
    actionTiles: run.actionTiles,
    keys: run.keys,
    enemyProjectiles: run.enemyProjectiles,
    enemyAoeZones: run.enemyAoeZones,
    nightMobPool: run.nightMobPool,
    contentId: run.contentId,
    getState: () => ({
      mode: run.mode,
      phase: run.phase,
      player: run.player,
      enemies: run.enemies,
      drops: run.drops,
      lit: run.lit,
      elapsed: run.elapsed,
      survival: run.survival,
      autoAttackEnabled: run.autoAttackEnabled,
      pointerPress: run.getPointerPress(),
      craftJob: run.getCraftJob(),
      hitStop: run.hitStop,
      navigation: run.navigation,
    }),
    clearAt: (x, y, r) => run.clearAt(x, y, r),
    move: (...args) => run.move(...args),
    startAction: (...args) => run.startAction(...args),
    sound: (...args) => run.sound(...args),
    impact: (...args) => run.impact(...args),
    sparks: (...args) => run.sparks(...args),
    rect: (...args) => run.rect(...args),
    renderHud: () => run.renderHud(),
    setMessage: (msg) => run.setMessage(msg),
    say: (...args) => run.say(...args),
    finish: (won) => run.finish(won),
    healingDrop: (at) => run.healingDrop(at),
    loadout: () => run.loadout(),
    combatWeapon: () => run.combatWeapon(),
    maxHealth: () => run.maxHealth(),
    renderAdventureQuests: () => run.renderAdventureQuests(),
    interactCommissions: () => run.interactCommissions(),
    discoverLandmark: (item) => run.discoverLandmark(item),
    interactLoot: (item) => run.interactLoot(item),
    nearIceFishingSpot: () => run.nearIceFishingSpot(),
    fishAt: (spot) => run.fishAt(spot),
    nearNightVisitor: () => run.nearNightVisitor(),
    feedNightGuest: (guest) => run.feedNightGuest(guest),
    interactCell: () => run.interactCell(),
    heldTool: () => run.heldTool(),
    examineSite: (cell, nearby) => run.examineSite(cell, nearby),
    cultivatedAt: (x, y) => run.cultivatedAt(x, y),
    actSurvival: (cell, tool) => run.actSurvival(cell, tool),
    tapTerrain: (cell, tool) => run.tapTerrain(cell, tool),
    attackToward: (at) => run.attackToward(at),
    campProjectDone: (id) => run.campProjectDone(id),
    exposeRaider: (enemy) => run.exposeRaider(enemy),
    approaches: () => run.approaches(),
    raidRecoveryPaths: () => run.raidRecoveryPaths(),
    worldCell: (actor) => run.worldCell(actor),
    sameTile: (a, b) => run.sameTile(a, b),
    invalidateHeatSources: () => run.invalidateHeatSources(),
    writeSave: (force) => run.writeSave(force),
    dropGroundItems: (at, items) => run.dropGroundItems(at, items),
    tickRaid: () => run.tickRaid(),
    biomeAt: (x, y) => run.biomeAt(x, y),
    presentElements: (events) => run.presentElements(events),
    onDefeated: () => {
      run.defeated++;
    },
    setFlash: (value) => {
      run.flash = value;
    },
    clearAttackBuffer: () => {
      run.attackBuffer = 0;
    },
  }));
}
</file>

<file path="src/frontend/src/survival/survivalEntryFarming.js">
import { entryImports } from "./survivalEntryImports.js";

const { createFarmingAndActions } = entryImports;

export function wireSurvivalFarming(run) {
  ({
    canReachCell: run.canReachCell,
    worldCell: run.worldCell,
    canvasTile: run.canvasTile,
    hoverCell: run.hoverCell,
    facingCell: run.facingCell,
    interactCell: run.interactCell,
    clearPointer: run.clearPointer,
    clearGameplayInput: run.clearGameplayInput,
    sameTile: run.sameTile,
    say: run.say,
    buildingBlocks: run.buildingBlocks,
    featureAt: run.featureAt,
    cellOverlaps: run.cellOverlaps,
    checkBuildPlacement: run.checkBuildPlacement,
    tapTerrain: run.tapTerrain,
    tappedTerrainAction: run.tappedTerrainAction,
    attackToward: run.attackToward,
    ripeCrop: run.ripeCrop,
    holdPointer: run.holdPointer,
    actSurvival: run.actSurvival,
    consumeProvision: run.consumeProvision,
    eat: run.eat,
    progressAnimal: run.progressAnimal,
    fenceNeighbors: run.fenceNeighbors,
    cancelPointerAction: run.cancelPointerAction,
    getPointerPress: run.getPointerPress,
    setPointerPress: run.setPointerPress,
    setMousePosition: run.setMousePosition,
    setPointerSelection: run.setPointerSelection,
    consumePointerTool: run.consumePointerTool,
    clearPointerCell: run.clearPointerCell,
    resetNextWork: run.resetNextWork,
    clearNaturalHits: run.clearNaturalHits,
    getNaturalHits: run.getNaturalHits,
  } = createFarmingAndActions({
    $: run.$,
    canvas: run.canvas,
    getSurvivalCamp: () => run.survivalCamp,
    getWell: () => run.well,
    world: run.world,
    removedResources: run.removedResources,
    tuning: run.tuning,
    rates: run.rates,
    contentById: run.contentById,
    henId: run.henId,
    plotId: run.plotId,
    wheatCropId: run.wheatCropId,
    stockLabels: run.stockLabels,
    provisions: run.provisions,
    plans: run.plans,
    recipes: run.recipes,
    wildPlants: run.wildPlants,
    survivalStockKey: run.survivalStockKey,
    DAY_SECONDS: run.DAY_SECONDS,
    getState: () => ({
      mode: run.mode,
      phase: run.phase,
      survival: run.survival,
      player: run.player,
      enemies: run.enemies,
      seededWorld: run.seededWorld,
      plantRegistry: run.plantRegistry,
      weatherState: run.weatherState,
      weatherMods: run.weatherMods,
      dailyClock: run.dailyClock,
      dayTime: run.dayTime,
      tick: run.tick,
      camera: run.camera,
      keys: run.keys,
    }),
    setWeatherMods: (nextMods) => {
      run.weatherMods = nextMods;
    },
    setDayTime: (nextDayTime) => {
      run.dayTime = nextDayTime;
    },
    setEmberBrazierTime: (nextTime) => {
      run.emberBrazierTime = nextTime;
    },
    incrementObstacleVersion: () => {
      run.obstacleVersion++;
    },
    clearWildlifeSector: () => run.clearWildlifeSector(),
    clearRaidPaths: () => run.clearRaidPaths(),
    invalidateHeatSources: () => run.invalidateHeatSources(),
    invalidateMiniLayer: () => run.invalidateMiniLayer(),
    clearVisibleCells: () => run.clearVisibleCells(),
    invalidateEdge: (x, y) => run.invalidateEdge(x, y),
    containsTile: (x, y) => run.containsTile(x, y),
    clearAt: (x, y, r) => run.clearAt(x, y, r),
    terrainTile: (x, y) => run.terrainTile(x, y),
    biomeAt: (x, y) => run.biomeAt(x, y),
    groundTile: (x, y) => run.groundTile(x, y),
    isSurvivalNearWater: (x, y) => run.isSurvivalNearWater(x, y),
    getSurvivalTerrainTag: (x, y, nearWater) =>
      run.getSurvivalTerrainTag(x, y, nearWater),
    survivalElementStep: (dt, freeze, sleeping) =>
      run.survivalElementStep(dt, freeze, sleeping),
    igniteBesideTorch: (x, y) => run.igniteBesideTorch(x, y),
    updateTime: () => run.updateTime(),
    beginWinterDay: () => run.beginWinterDay(),
    renderHud: () => run.renderHud(),
    survivalHud: () => run.survivalHud(),
    paintPack: () => run.paintPack(),
    writeSave: (force) => run.writeSave(force),
    setMessage: (msg) => run.setMessage(msg),
    sound: (...args) => run.sound(...args),
    sparks: (...args) => run.sparks(...args),
    impact: (...args) => run.impact(...args),
    miningPulse: run.miningPulse,
    actionAt: (...args) => run.actionAt(...args),
    openTechTree: () => run.openTechTree(),
    beginCraft: (id) => run.beginCraft(id),
    stockCanPay: (cost) => run.stockCanPay(cost),
    stockPay: (cost) => run.stockPay(cost),
    availablePlanCost: (plan, material) =>
      run.availablePlanCost(plan, material),
    unlockProblem: (tech, meta) => run.unlockProblem(tech, meta),
    campProjectDone: (id) => run.campProjectDone(id),
    survivalViews: run.survivalViews,
    iceFishingSpotAt: (cell) => run.iceFishingSpotAt(cell),
    fishAt: (spot) => run.fishAt(spot),
    layRaidIce: (cell) => run.layRaidIce(cell),
    nightGuests: () => run.nightGuests(),
    feedNightGuest: (guest) => run.feedNightGuest(guest),
    examineSite: (cell, nearby) => run.examineSite(cell, nearby),
    attack: (dx, dy) => run.attack(dx, dy),
    attackable: (enemy) => run.attackable(enemy),
    cultivatedAt: (x, y) => run.cultivatedAt(x, y),
    canMatureSurvivalPlant: (plant) => run.canMatureSurvivalPlant(plant),
    wildPlantAt: (x, y, tile, biome) => run.wildPlantAt(x, y, tile, biome),
    rockMaterial: (x, y, tile, biome) => run.rockMaterial(x, y, tile, biome),
    oreTypes: run.oreTypes,
    rockArt: run.rockArt,
    harvestResource: (type) => run.harvestResource(type),
    harvestable: (type) => run.harvestable(type),
    dropGroundItems: (at, items) => run.dropGroundItems(at, items),
    collectGroundItems: (targetId) => run.collectGroundItems(targetId),
    updatePickupBar: (receipts) => run.updatePickupBar(receipts),
    tendWildAnimal: (animal) => run.tendWildAnimal(animal),
    getWildlife: () => run.getWildlife(),
    getCraftJob: () => run.getCraftJob(),
    getChosenPlan: () => run.getChosenPlan(),
    heldQuickItem: () => run.heldQuickItem(),
    heldTool: () => run.heldTool(),
    heldMaterial: () => run.heldMaterial(),
    clearAttackBuffer: () => {
      run.attackBuffer = 0;
    },
  }));
}
</file>

<file path="src/frontend/src/survival/survivalEntryState.js">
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

export function initializeSurvivalEntryState(run) {
  run.rates = survivalRates(run.tuning);

  run.crossModeUnlocks = readCrossModeUnlocks();

  run.weatherState = createWeatherState();

  run.weatherMods = getWeatherModifiers(run.weatherState);

  run.plantRegistry = createPlantRegistry();

  run.weatherRenderer = createWeatherRenderer(() => run.ambientQuality);

  run.rainArt = createSurvivalRainArt();

  run.$ = (id) => document.getElementById(id);

  run.$("version").textContent = `v${version}`;

  ({
    contentById: run.contentById,
    contentEntry: run.contentEntry,
    contentId: run.contentId,
    defineContent: run.defineContent,
    defineContentGroup: run.defineContentGroup,
  } = createContentRegistry(run.catalogDefinitions));

  run.canvas = run.$("game");

  run.ctx = run.canvas.getContext("2d");

  run.mini = run.$("map").getContext("2d");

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

  run.survivalCamp = run.camp;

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
}
</file>

<file path="src/frontend/src/survival/survivalEntryWorld.js">
import { entryImports } from "./survivalEntryImports.js";

const {
  MobPool,
  createSurvivalLighting,
  createSurvivalParticles,
  createTerrainSprites,
  createWorldMap,
} = entryImports;

export function wireSurvivalWorld(run) {
  run.paintElementRect = (color, x, y, w, h) =>
    run.rect(`#${color.toString(16).padStart(6, "0")}`, x, y, w, h);

  run.nightMobPool = new MobPool(32, () => ({}));

  run.nightSerial = 0;

  run.spawnView = () => ({
    x: run.camera.x,
    y: run.camera.y,
    width: run.canvas.width,
    height: run.canvas.height,
  });

  ({
    castShadow: run.castShadow,
    postProcess: run.postProcess,
    syncSurvivalLight: run.syncSurvivalLight,
    applyLighting: run.applyLighting,
  } = createSurvivalLighting({
    canvas: run.canvas,
    ctx: run.ctx,
    DAY_SECONDS: run.DAY_SECONDS,
    survivalGrid: run.survivalGrid,
    getState: () => ({
      survival: run.survival,
      player: run.player,
      weatherMods: run.weatherMods,
      plantRegistry: run.plantRegistry,
      elementGrid: run.elementGrid,
      obstacleVersion: run.obstacleVersion,
    }),
    getCamera: () => run.camera,
    getLighting: () => run.lighting,
    getTick: () => run.tick,
    lightAt: run.lightAt,
    survivalHeatSources: () => run.survivalHeatSources(),
    spawnView: () => run.spawnView(),
  }));

  ({
    spawn: run.spawn,
    sparks: run.sparks,
    pushFoliageByActors: run.pushFoliageByActors,
    windAt: run.windAt,
    pushParticles: run.pushParticles,
    ambientTick: run.ambientTick,
    stepParticles: run.stepParticles,
    drawParticles: run.drawParticles,
    clearParticles: run.clearParticles,
  } = createSurvivalParticles({
    ctx: run.ctx,
    rect: (color, x, y, w, h) => run.rect(color, x, y, w, h),
    mode: "survival",
    ambientScale: () => run.ambientQuality,
    getState: () => ({
      player: run.player,
      enemies: run.enemies,
      wildlife: run.getWildlife(),
    }),
    getCamera: () => run.camera,
    getLighting: () => run.lighting,
    getTick: () => run.tick,
    foliageAround: (...args) => run.foliageAround(...args),
    containsTile: (x, y) => run.containsTile(x, y),
    biomeAt: (x, y) => run.biomeAt(x, y),
  }));

  ({
    drawShores: run.drawShores,
    wheatStages: run.wheatStages,
    fenceTexture: run.fenceTexture,
    groundTexture: run.groundTexture,
    waterTexture: run.waterTexture,
    tuftSprite: run.tuftSprite,
    flame: run.flame,
    drawTree: run.drawTree,
    stepFoliage: run.stepFoliage,
    foliageAround: run.foliageAround,
    shockFoliage: run.shockFoliage,
    getFoliage: run.getFoliage,
    clearFoliage: run.clearFoliage,
    edgeInfo: run.edgeInfo,
    edgeDither: run.edgeDither,
    clearEdgeCache: run.clearEdgeCache,
    invalidateEdge: run.invalidateEdge,
  } = createTerrainSprites({
    ctx: run.ctx,
    getTick: () => run.tick,
    windAt: (x, y) => run.windAt(x, y),
    containsTile: (x, y) => run.containsTile(x, y),
    terrainTile: (x, y) => run.terrainTile(x, y),
    biomeAt: (x, y) => run.biomeAt(x, y),
    iceFishingSpotAt: (cell) => run.iceFishingSpotAt(cell),
  }));

  ({
    containsTile: run.containsTile,
    validCell: run.validCell,
    biomeAt: run.biomeAt,
    groundTile: run.groundTile,
    survivalChunk: run.survivalChunk,
    unloadDistantChunks: run.unloadDistantChunks,
    terrainTile: run.terrainTile,
    isSurvivalNearWater: run.isSurvivalNearWater,
    getSurvivalTerrainTag: run.getSurvivalTerrainTag,
    survivalHeatSources: run.survivalHeatSources,
    invalidateHeatSources: run.invalidateHeatSources,
    resetActiveChunk: run.resetActiveChunk,
    mainCampCircle: run.mainCampCircle,
    updateCampShelter: run.updateCampShelter,
  } = createWorldMap({
    mode: "survival",
    camp: run.camp,
    world: run.world,
    chunks: run.chunks,
    removedResources: run.removedResources,
    getState: () => ({
      survival: run.survival,
      player: run.player,
      seededWorld: run.seededWorld,
      biomeGrid: run.biomeGrid,
      weatherMods: run.weatherMods,
      tuning: run.tuning,
    }),
    ecologyBiome: (x, y) => run.ecologyBiome(x, y),
    campProjectDone: (id) => run.campProjectDone(id),
    survivalViews: run.survivalViews,
  }));
}
</file>

<file path="src/frontend/tsconfig.json">
{
  "compilerOptions": {
    "target": "ESNext",
    "useDefineForClassFields": true,
    "lib": ["DOM", "DOM.Iterable", "ESNext"],
    "allowJs": true,
    "checkJs": false,
    "skipLibCheck": true,
    "allowSyntheticDefaultImports": true,
    "strict": true,
    "noUnusedLocals": false,
    "noUnusedParameters": false,
    "forceConsistentCasingInFileNames": true,
    "module": "ESNext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "incremental": true,
    "tsBuildInfoFile": "./node_modules/.cache/tsbuildinfo",
    "jsx": "react-jsx",
    "types": ["vite/client", "node"],
    "paths": {
      "declarations/*": ["../declarations/*"],
      "@/*": ["./src/*"]
    }
  },
  "include": ["src"],
  "exclude": [
    "node_modules",
    "dist",
    "build",
    "*.config.js"
  ]
}
</file>

<file path="src/frontend/src/survival/main.js">
import { loadQuarryVeins } from "../game/textures/survivalRockArt.ts";
import { wireSurvivalActivities } from "./survivalEntryActivities.js";
import { wireSurvivalCombat } from "./survivalEntryCombat.js";
import { prepareSurvivalEntryData } from "./survivalEntryData.js";
import { wireSurvivalEcology } from "./survivalEntryEcology.js";
import { createSurvivalEntryElements } from "./survivalEntryElements.js";
import { wireSurvivalEnvironment } from "./survivalEntryEnvironment.js";
import { createSurvivalEntryFarmTick } from "./survivalEntryFarmTick.js";
import { wireSurvivalFarming } from "./survivalEntryFarming.js";
import { createSurvivalEntryFeedback } from "./survivalEntryFeedback.js";
import { createSurvivalEntryFrame } from "./survivalEntryFrame.js";
import { wireSurvivalHud } from "./survivalEntryHud.js";
import { entryImports } from "./survivalEntryImports.js";
import { launchSurvivalEntry } from "./survivalEntryLaunch.js";
import { createSurvivalEntryModeChange } from "./survivalEntryModeChange.js";
import { createSurvivalEntryModes } from "./survivalEntryModes.js";
import { createSurvivalEntryMovement } from "./survivalEntryMovement.js";
import { createSurvivalEntryPlayer } from "./survivalEntryPlayer.js";
import { wireSurvivalProjects } from "./survivalEntryProjects.js";
import { wireSurvivalRenderer } from "./survivalEntryRenderer.js";
import { wireSurvivalSaveGear } from "./survivalEntrySaveGear.js";
import { initializeSurvivalEntrySession } from "./survivalEntrySession.js";
import { initializeSurvivalEntryState } from "./survivalEntryState.js";
import { createSurvivalEntryTick } from "./survivalEntryTick.js";
import { wireSurvivalWorld } from "./survivalEntryWorld.js";

const run = {};
// Make the original hoisted functions available before any startup side effects.
Object.assign(run, createSurvivalEntryFeedback(run));
Object.assign(run, createSurvivalEntryElements(run));
Object.assign(run, createSurvivalEntryMovement(run));
Object.assign(run, createSurvivalEntryPlayer(run));
Object.assign(run, createSurvivalEntryModes(run));
Object.assign(run, createSurvivalEntryModeChange(run));
Object.assign(run, createSurvivalEntryTick(run));
Object.assign(run, createSurvivalEntryFarmTick(run));
Object.assign(run, createSurvivalEntryFrame(run));
prepareSurvivalEntryData(run);
const { loadWorldTuning } = entryImports;
const [tuning, oreSheet] = await Promise.all([
  loadWorldTuning(() => run.clearRaidPaths()),
  loadQuarryVeins(),
]);
run.tuning = tuning;
initializeSurvivalEntryState(run);
initializeSurvivalEntrySession(run);
wireSurvivalEnvironment(run);
wireSurvivalWorld(run);
wireSurvivalSaveGear(run);
wireSurvivalProjects(run);
wireSurvivalActivities(run);
wireSurvivalCombat(run);
wireSurvivalEcology(run, oreSheet);
wireSurvivalHud(run);
wireSurvivalFarming(run);
wireSurvivalRenderer(run);
launchSurvivalEntry(run);
</file>

<file path="src/frontend/src/survival/survivalEntryLaunch.js">
import { entryImports } from "./survivalEntryImports.js";
import { bindSurvivalLifecycle } from "./survivalEntryLifecycle.js";

const { setSnapshotReader, bindSurvivalInputs } = entryImports;

export function launchSurvivalEntry(run) {
  bindSurvivalInputs({
    $: run.$,
    canvas: run.canvas,
    getSurvivalCamp: () => run.survivalCamp,
    keys: run.keys,
    autoAttackKey: run.autoAttackKey,
    terrainContent: run.terrainContent,
    oreTypes: run.oreTypes,
    getState: () => ({
      mode: run.mode,
      phase: run.phase,
      survival: run.survival,
      player: run.player,
      muted: run.muted,
      autoAttackEnabled: run.autoAttackEnabled,
      shakeEnabled: run.shakeEnabled,
      reducedMotion: run.reducedMotion,
      tick: run.tick,
    }),
    setPhase: (nextPhase) => {
      run.phase = nextPhase;
    },
    setMuted: (nextMuted) => {
      run.muted = nextMuted;
      run.setMuted(nextMuted);
    },
    setAutoAttackEnabled: (next) => {
      run.autoAttackEnabled = next;
    },
    setShakeEnabled: (next) => {
      run.shakeEnabled = next;
    },
    setReducedMotion: run.setReducedMotion,
    setAttackBuffer: (val) => {
      run.attackBuffer = val;
    },
    setInteractionBuffered: (val) => {
      run.interactionBuffered = val;
    },
    clearDiscoveryTimer: () => clearTimeout(run.discoveryTimer),
    continueSurvival: () => run.continueSurvival(),
    togglePause: () => run.togglePause(),
    respawnSurvival: () => run.respawnSurvival(),
    modeMenu: () => run.modeMenu(),
    openTechTree: () => run.openTechTree(),
    closeTechTree: () => run.closeTechTree(),
    paintTechTree: () => run.paintTechTree(),
    researchTechnology: (key) => run.researchTechnology(key),
    contributeCampProject: (id) => run.contributeCampProject(id),
    openGear: () => run.openGear(),
    equipItem: (id) => run.equipItem(id),
    openPack: () => run.openPack(),
    beginCraft: (id) => run.beginCraft(id),
    cancelCraft: () => run.cancelCraft(),
    consumeProvision: (id) => run.consumeProvision(id),
    exchangeFishingFind: (id) => run.exchangeFishingFind(id),
    selectQuickSlot: (slot) => run.selectQuickSlot(slot),
    placementOptions: (material) => run.placementOptions(material),
    heldMaterial: () => run.heldMaterial(),
    heldTool: () => run.heldTool(),
    cancelPointerAction: () => run.cancelPointerAction(),
    setChosenPlan: (plan) => run.setChosenPlan(plan),
    closeBlueprintMenu: () => run.closeBlueprintMenu(),
    editableQuickSlot: (index) => run.editableQuickSlot(index),
    getPackQuickSlot: () => run.getPackQuickSlot(),
    setPackQuickSlot: (index) => run.setPackQuickSlot(index),
    paintPackQuickbar: () => run.paintPackQuickbar(),
    assignQuickSlot: (index, id) => run.assignQuickSlot(index, id),
    eat: () => run.eat(),
    writeSave: (force) => run.writeSave(force),
    survivalHud: () => run.survivalHud(),
    invalidateHeatSources: () => run.invalidateHeatSources(),
    invalidateMiniLayer: () => run.invalidateMiniLayer(),
    setSelectedOre: (ore) => run.setSelectedOre(ore),
    drawMini: () => run.drawMini(),
    paintNightForecast: () => run.paintNightForecast(),
    paintVisitorOffer: () => run.paintVisitorOffer(),
    cancelCampRaid: () => run.cancelCampRaid(),
    nearIceFishingSpot: () => run.nearIceFishingSpot(),
    fishAt: (spot) => run.fishAt(spot),
    nearNightVisitor: () => run.nearNightVisitor(),
    feedNightGuest: (guest) => run.feedNightGuest(guest),
    openWorldPicker: () => run.openWorldPicker(),
    validWorldId: (id) => run.validWorldId(id),
    changeMode: (next, worldId, preset) =>
      run.changeMode(next, worldId, preset),
    seedFromText: (text) => run.seedFromText(text),
    worldCell: (actor) => run.worldCell(actor),
    saveLandmarkTarget: (id) => run.saveLandmarkTarget(id),
    paintLandmarkControls: () => run.paintLandmarkControls(),
    clearGameplayInput: () => run.clearGameplayInput(),
    canvasTile: (x, y) => run.canvasTile(x, y),
    tappedTerrainAction: (press, cell) => run.tappedTerrainAction(press, cell),
    getCraftJob: () => run.getCraftJob(),
    getPointerPress: () => run.getPointerPress(),
    setPointerPress: (next) => run.setPointerPress(next),
    setMousePosition: (pos) => run.setMousePosition(pos),
    setPointerSelection: (cell, tool) => run.setPointerSelection(cell, tool),
    refreshCrossModeUnlocks: () => run.refreshCrossModeUnlocks(),
  });

  setSnapshotReader(() => ({
    mode: "Survival",
    schemaVersion: run.SAVE_VERSION,
    phase: run.phase,
    seed: run.survival?.seed,
    ageSec: run.survival ? Math.floor(run.survival.age) : undefined,
    day: run.dailyClock?.day,
    weather: run.weatherMods?.name,
    raidStage: run.survival?.raid?.stage,
    hero: run.player
      ? {
          x: Math.round(run.player.x),
          y: Math.round(run.player.y),
          hp: run.player.hp,
        }
      : undefined,
  }));

  run.changeMode("survival");

  bindSurvivalLifecycle(run);

  requestAnimationFrame(run.frame);
}
</file>

<file path="src/frontend/src/survival/survivalEntryRenderer.js">
import { entryImports } from "./survivalEntryImports.js";

const { createSurvivalRenderer } = entryImports;

export function wireSurvivalRenderer(run) {
  ({
    rect: run.rect,
    sprite: run.sprite,
    shadow: run.shadow,
    startAction: run.startAction,
    actionAt: run.actionAt,
    drawBuildBounce: run.drawBuildBounce,
    inView: run.inView,
    clearVisibleCells: run.clearVisibleCells,
    draw: run.draw,
    resetCamera: run.resetCamera,
  } = createSurvivalRenderer({
    basinFogEnabled:
      !import.meta.env.DEV ||
      !new URLSearchParams(globalThis.location?.search).has("noBasinFog"),
    terrainCacheEnabled:
      !import.meta.env.DEV ||
      new URLSearchParams(globalThis.location?.search).get("terrainCache") !==
        "0",
    clearCombatPath: (from, to) => run.clearCombatPath(from, to),
    ctx: run.ctx,
    canvas: run.canvas,
    camp: run.camp,
    getWell: () => run.well,
    altars: run.altars,
    gate: run.gate,
    core: run.core,
    enemyProjectiles: run.enemyProjectiles,
    enemyAoeZones: run.enemyAoeZones,
    tuning: run.tuning,
    contentId: run.contentId,
    paintElementRect: run.paintElementRect,
    survivalViews: run.survivalViews,
    weatherRenderer: run.weatherRenderer,
    rainArt: run.rainArt,
    wildPlants: run.wildPlants,
    oreTypes: run.oreTypes,
    rockArt: run.rockArt,
    plantArt: run.plantArt,
    cultivatedPlantArt: run.cultivatedPlantArt,
    cultivatedPlantStages: run.cultivatedPlantStages,
    wildAnimalArt: run.wildAnimalArt,
    wildSpeciesById: run.wildSpeciesById,
    getState: () => ({
      mode: run.mode,
      phase: run.phase,
      survival: run.survival,
      player: run.player,
      enemies: run.enemies,
      drops: run.drops,
      lit: run.lit,
      camera: run.camera,
      tick: run.tick,
      clock: run.clock,
      flash: run.flash,
      frameDt: run.frameDt,
      trauma: run.trauma,
      impulseX: run.impulseX,
      impulseY: run.impulseY,
      impactRings: run.impactRings,
      shakeEnabled: run.shakeEnabled,
      reducedMotion: run.reducedMotion,
      snowTracks: run.snowTracks,
      weatherMods: run.weatherMods,
      seededWorld: run.seededWorld,
      plantRegistry: run.plantRegistry,
      elementMarks: run.elementMarks,
      henId: run.henId,
    }),
    unloadDistantChunks: () => run.unloadDistantChunks(),
    containsTile: (x, y) => run.containsTile(x, y),
    mainCampCircle: () => run.mainCampCircle(),
    terrainTile: (x, y) => run.terrainTile(x, y),
    biomeAt: (x, y) => run.biomeAt(x, y),
    spawnView: () => run.spawnView(),
    drawRaidMarker: () => run.drawRaidMarker(),
    applyLighting: () => run.applyLighting(),
    postProcess: () => run.postProcess(),
    drawParticles: (glow) => run.drawParticles(glow),
    castShadow: (...args) => run.castShadow(...args),
    campProjectDone: (id) => run.campProjectDone(id),
    campProjectPoint: (id) => run.campProjectPoint(id),
    drawCampProject: (id, paint) => run.drawCampProject(id, paint),
    fenceNeighbors: (tx, ty, useCache) => run.fenceNeighbors(tx, ty, useCache),
    getTerrainHelpers: () => ({
      drawShores: run.drawShores,
      wheatStages: run.wheatStages,
      fenceTexture: run.fenceTexture,
      groundTexture: run.groundTexture,
      waterTexture: run.waterTexture,
      tuftSprite: run.tuftSprite,
      flame: run.flame,
      drawTree: run.drawTree,
      getFoliage: run.getFoliage,
      edgeInfo: run.edgeInfo,
      edgeDither: run.edgeDither,
    }),
    windAt: (x, y) => run.windAt(x, y),
    iceFishingSpotAt: (cell) => run.iceFishingSpotAt(cell),
    rockMaterial: (x, y, tile, biome) => run.rockMaterial(x, y, tile, biome),
    wildPlantAt: (x, y, tile, biome) => run.wildPlantAt(x, y, tile, biome),
    veinAt: (x, y, tile, biome) => run.veinAt(x, y, tile, biome),
    cultivatedAt: (x, y) => run.cultivatedAt(x, y),
    harvestResource: (type) => run.harvestResource(type),
    harvestable: (type) => run.harvestable(type),
    canReachCell: (cell) => run.canReachCell(cell),
    hoverCell: () => run.hoverCell(),
    facingCell: () => run.facingCell(),
    canvasTile: (x, y) => run.canvasTile(x, y),
    heldQuickItem: () => run.heldQuickItem(),
    heldTool: () => run.heldTool(),
    heldMaterial: () => run.heldMaterial(),
    getChosenPlan: () => run.getChosenPlan(),
    checkBuildPlacement: (cell, type, material) =>
      run.checkBuildPlacement(cell, type, material),
    loadout: () => run.loadout(),
    combatWeapon: () => run.combatWeapon(),
    target: () => run.target(),
    shieldRaised: (enemy) => run.shieldRaised(enemy),
    drawArrows: () => run.drawArrows(),
    addGearActors: (actors) => run.addGearActors(actors),
    drawMini: () => run.drawMini(),
    resetMiniClock: () => {
      run.clock = 0;
    },
    nightGuests: () => run.nightGuests(),
    getCampCritters: () => run.getCampCritters(),
    getCritterWork: () => run.getCritterWork(),
    getCritterGiftBubble: () => run.getCritterGiftBubble(),
    getFishingState: () => run.getFishingState(),
    drawFishingSplash: (...args) => run.fishingSplash.draw(...args),
    getCraftJob: () => run.getCraftJob(),
    getNaturalHits: () => run.getNaturalHits(),
    getDropMotion: () => run.getDropMotion(),
    getWildlife: () => run.getWildlife(),
    getPointerPress: () => run.getPointerPress(),
  }));

  run.healingPickupId = run.contentId("pickup", "heal");
}
</file>

<file path="src/frontend/src/survival/survivalEntrySession.js">
import { createFishingSplash } from "../game/textures/fishingSplash.ts";
import { bindMiningHaptics } from "./miningHaptics.js";
import { entryImports } from "./survivalEntryImports.js";

const {
  playContextSfx,
  SurvivalWind,
  JuiceBus,
  createCampfireToastManager,
  SurvivalEntityViews,
  winterDay,
  createSurvivalAudio,
  clamp,
  dayStages,
} = entryImports;

export function initializeSurvivalEntrySession(run) {
  ({
    unlockAudio: run.unlockAudio,
    sound: run.sound,
    setMuted: run.setMuted,
    getContext: run.getContext,
    getMix: run.getMix,
  } = createSurvivalAudio({
    clamp,
    isMuted: () => run.muted,
  }));

  run.dailyClock = winterDay(1, run.rates.daySec, run.rates.nightSec, 0);

  run.dayTime = 0;

  run.lighting = dayStages[0];

  run.hitStop = 0;

  run.trauma = 0;

  run.impulseX = 0;

  run.impulseY = 0;

  run.attackBuffer = 0;

  run.interactionBuffered = false;

  run.footTravel = 0;

  run.impactRings = [];

  run.fireClock = 0;
  run.miningPulse = bindMiningHaptics(run.$("miningHaptics"));

  run.autoAttackKey = "emberwood-auto-attack";

  run.autoAttackEnabled = true;

  try {
    run.autoAttackEnabled = localStorage.getItem(run.autoAttackKey) !== "off";
  } catch {}

  const systemReducedMotion =
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  run.shakeEnabled = !systemReducedMotion;
  run.reducedMotion = systemReducedMotion;
  const motionKey = "emberwood-survival-reduced-motion";
  try {
    const motion = localStorage.getItem(motionKey);
    if (motion === "on" || motion === "off")
      run.reducedMotion = motion === "on";
  } catch {
    // Use the system preference when storage is unavailable.
  }

  run.setReducedMotion = (next) => {
    run.reducedMotion = next;
    try {
      localStorage.setItem(motionKey, next ? "on" : "off");
    } catch {
      // The preference still works during this session.
    }
  };

  const pineWind =
    import.meta.env.DEV &&
    new URLSearchParams(window.location.search).get("pineWind") === "1";
  run.survivalWind = new SurvivalWind(
    pineWind
      ? `${import.meta.env.BASE_URL}src/assets/survival/pine-wind.ogg`
      : undefined,
  );
  run.fishingSplash = createFishingSplash(
    !import.meta.env.DEV ||
      new URLSearchParams(window.location.search).get("biteSplash") !== "0",
  );

  run.survivalJuice = new JuiceBus(
    undefined,
    ({ type, x, y, payload }) => {
      if (
        payload.kind === "fishing_bite" &&
        run.fishingSplash.trigger(x, y, run.tick)
      )
        return;
      const ember = type === "camp.ember";
      run.sparks(
        x,
        y - 3,
        payload.color ?? "#bfdfab",
        payload.count ?? 3,
        ember ? "ember" : payload.material === "water" ? "water" : "wood",
      );
    },
    (cue, pitch) => {
      const ctxAudio = run.getContext();
      if (!run.muted && ctxAudio?.state === "running") {
        playContextSfx(ctxAudio, run.getMix(), cue, pitch);
      }
    },
  );

  run.survivalViews = new SurvivalEntityViews(
    run.survivalJuice,
    () => run.reducedMotion,
  );

  run.campfireToast = createCampfireToastManager(run.$("campfireStory"));

  run.obstacleVersion = 0;

  run.elementGrid = undefined;

  run.elementMarks = undefined;

  run.biomeGrid = null;

  run.survivalBaseTerrain = null;

  run.seededWorld = null;

  run.snowTracks = [];

  run.chunks = new Map();

  run.removedResources = new Set();

  run.survivalRoads = new Set();

  run.survival = null;

  run.saveTime = 0;

  run.emberBrazierTime = 0;

  run.menuReturnPhase = "play";

  run.discoveryTimer = undefined;
}
</file>

</files>
