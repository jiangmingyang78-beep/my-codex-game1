// @ts-check
import { entryImports } from "./survivalEntryImports.js";

const {
  MobPool,
  createSurvivalLighting,
  createSurvivalParticles,
  createTerrainSprites,
  createWorldMap,
} = entryImports;

/**
 * @param {import("./survivalEntryStages").SurvivalEntryWithSurface} run
 * @param {import("../game/textures/survivalTreeArt").TreeSheet | null} [treeSheet]
 * @param {import("../game/textures/survivalStructureArt").StructureSheet | null} [structureSheet]
 */
export function wireSurvivalWorld(
  run,
  treeSheet = null,
  structureSheet = null,
) {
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
      dailyClock: run.dailyClock,
      elementGrid: run.elementGrid,
      obstacleVersion: run.obstacleVersion,
      reducedMotion: run.reducedMotion,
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
    /** @type {typeof run.rect} */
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
    /** @type {typeof run.foliageAround} */
    foliageAround: (...args) => run.foliageAround(...args),
    /** @type {typeof run.containsTile} */
    containsTile: (x, y) => run.containsTile(x, y),
    /** @type {typeof run.biomeAt} */
    biomeAt: (x, y) => run.biomeAt(x, y),
  }));

  ({
    drawShores: run.drawShores,
    wheatStages: run.wheatStages,
    fenceTexture: run.fenceTexture,
    structureArt: run.structureArt,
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
    /** @type {typeof run.windAt} */
    windAt: (x, y) => run.windAt(x, y),
    /** @type {typeof run.containsTile} */
    containsTile: (x, y) => run.containsTile(x, y),
    /** @type {typeof run.terrainTile} */
    terrainTile: (x, y) => run.terrainTile(x, y),
    /** @type {typeof run.biomeAt} */
    biomeAt: (x, y) => run.biomeAt(x, y),
    /** @type {typeof run.iceFishingSpotAt} */
    iceFishingSpotAt: (cell) => run.iceFishingSpotAt(cell),
    treeSheet,
    structureSheet,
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
    /** @type {typeof run.ecologyBiome} */
    ecologyBiome: (x, y) => run.ecologyBiome(x, y),
    /** @type {typeof run.campProjectDone} */
    campProjectDone: (id) => run.campProjectDone(id),
    survivalViews: run.survivalViews,
  }));
}
