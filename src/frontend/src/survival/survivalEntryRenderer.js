// @ts-check
import { entryImports } from "./survivalEntryImports.js";

const { createSurvivalRenderer } = entryImports;

/** @param {import("./survivalRunContext").SurvivalRunContext} run */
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
    /** @type {typeof run.clearCombatPath} */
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
    /** @type {typeof run.containsTile} */
    containsTile: (x, y) => run.containsTile(x, y),
    mainCampCircle: () => run.mainCampCircle(),
    /** @type {typeof run.terrainTile} */
    terrainTile: (x, y) => run.terrainTile(x, y),
    /** @type {typeof run.biomeAt} */
    biomeAt: (x, y) => run.biomeAt(x, y),
    spawnView: () => run.spawnView(),
    drawRaidMarker: () => run.drawRaidMarker(),
    applyLighting: () => run.applyLighting(),
    postProcess: () => run.postProcess(),
    /** @type {typeof run.drawParticles} */
    drawParticles: (glow) => run.drawParticles(glow),
    /** @type {typeof run.castShadow} */
    castShadow: (...args) => run.castShadow(...args),
    /** @type {typeof run.campProjectDone} */
    campProjectDone: (id) => run.campProjectDone(id),
    /** @type {typeof run.campProjectPoint} */
    campProjectPoint: (id) => run.campProjectPoint(id),
    /** @type {typeof run.drawCampProject} */
    drawCampProject: (id, paint) => run.drawCampProject(id, paint),
    /** @type {typeof run.fenceNeighbors} */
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
    /** @type {typeof run.windAt} */
    windAt: (x, y) => run.windAt(x, y),
    /** @type {typeof run.iceFishingSpotAt} */
    iceFishingSpotAt: (cell) => run.iceFishingSpotAt(cell),
    /** @type {typeof run.rockMaterial} */
    rockMaterial: (x, y, tile, biome) => run.rockMaterial(x, y, tile, biome),
    /** @type {typeof run.wildPlantAt} */
    wildPlantAt: (x, y, tile, biome) => run.wildPlantAt(x, y, tile, biome),
    /** @type {typeof run.veinAt} */
    veinAt: (x, y, tile, biome) => run.veinAt(x, y, tile, biome),
    /** @type {typeof run.cultivatedAt} */
    cultivatedAt: (x, y) => run.cultivatedAt(x, y),
    /** @type {typeof run.harvestResource} */
    harvestResource: (type) => run.harvestResource(type),
    /** @type {typeof run.harvestable} */
    harvestable: (type) => run.harvestable(type),
    /** @type {typeof run.canReachCell} */
    canReachCell: (cell) => run.canReachCell(cell),
    hoverCell: () => run.hoverCell(),
    facingCell: () => run.facingCell(),
    /** @type {typeof run.canvasTile} */
    canvasTile: (x, y) => run.canvasTile(x, y),
    heldQuickItem: () => run.heldQuickItem(),
    heldTool: () => run.heldTool(),
    heldMaterial: () => run.heldMaterial(),
    getChosenPlan: () => run.getChosenPlan(),
    /** @type {typeof run.checkBuildPlacement} */
    checkBuildPlacement: (cell, type, material) =>
      run.checkBuildPlacement(cell, type, material),
    loadout: () => run.loadout(),
    combatWeapon: () => run.combatWeapon(),
    target: () => run.target(),
    /** @type {typeof run.shieldRaised} */
    shieldRaised: (enemy) => run.shieldRaised(enemy),
    drawArrows: () => run.drawArrows(),
    /** @type {typeof run.addGearActors} */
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
    /** @type {typeof run.fishingSplash.draw} */
    drawFishingSplash: (...args) => run.fishingSplash.draw(...args),
    getCraftJob: () => run.getCraftJob(),
    getNaturalHits: () => run.getNaturalHits(),
    getDropMotion: () => run.getDropMotion(),
    getWildlife: () => run.getWildlife(),
    getPointerPress: () => run.getPointerPress(),
  }));

  run.healingPickupId = run.contentId("pickup", "heal");
}
