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
