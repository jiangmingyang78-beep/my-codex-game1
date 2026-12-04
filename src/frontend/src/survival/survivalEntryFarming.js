import { activateMythTool } from "./mythGearRuntime.js";
import { entryImports } from "./survivalEntryImports.js";
// @ts-check
import { advanceSurvivalPressure } from "./survivalPressure.js";

const { createFarmingAndActions } = entryImports;

/**
 * @param {import("./survivalEntryStages").SurvivalEntryWithSurface} run
 * @returns {Pick<import("./survivalRunContext").SurvivalRunContext, "canReachCell">}
 */
export function wireSurvivalFarming(run) {
  let canReachCell;
  ({
    canReachCell,
    worldCell: run.worldCell,
    canvasTile: run.canvasTile,
    hoverCell: run.hoverCell,
    pointedEnemy: run.pointedEnemy,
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
    /** @param {NonNullable<typeof run.weatherMods>} nextMods */
    setWeatherMods: (nextMods) => {
      run.weatherMods = nextMods;
    },
    /** @param {NonNullable<typeof run.dayTime>} nextDayTime */
    setDayTime: (nextDayTime) => {
      run.dayTime = nextDayTime;
    },
    /** @param {NonNullable<typeof run.emberBrazierTime>} nextTime */
    setEmberBrazierTime: (nextTime) => {
      run.emberBrazierTime = nextTime;
    },
    incrementObstacleVersion: (
      /** @type {number=} */ x,
      /** @type {number=} */ y,
    ) => {
      if (x !== undefined && y !== undefined)
        run.elementGrid.terrainChanged(x, y);
      run.obstacleVersion++;
    },
    clearWildlifeSector: () => run.clearWildlifeSector(),
    clearRaidPaths: () => run.clearRaidPaths(),
    invalidateHeatSources: () => run.invalidateHeatSources(),
    invalidateMiniLayer: () => run.invalidateMiniLayer(),
    clearVisibleCells: () => run.clearVisibleCells(),
    /** @type {typeof run.invalidateEdge} */
    invalidateEdge: (x, y) => run.invalidateEdge(x, y),
    /** @type {typeof run.containsTile} */
    containsTile: (x, y) => run.containsTile(x, y),
    /** @type {typeof run.clearAt} */
    clearAt: (x, y, r) => run.clearAt(x, y, r),
    /** @type {typeof run.terrainTile} */
    terrainTile: (x, y) => run.terrainTile(x, y),
    /** @type {typeof run.biomeAt} */
    biomeAt: (x, y) => run.biomeAt(x, y),
    /** @type {typeof run.groundTile} */
    groundTile: (x, y) => run.groundTile(x, y),
    /** @type {typeof run.isSurvivalNearWater} */
    isSurvivalNearWater: (x, y) => run.isSurvivalNearWater(x, y),
    /** @type {typeof run.getSurvivalTerrainTag} */
    getSurvivalTerrainTag: (x, y, nearWater) =>
      run.getSurvivalTerrainTag(x, y, nearWater),
    /** @type {typeof run.survivalElementStep} */
    survivalElementStep: (dt, freeze, sleeping) =>
      run.survivalElementStep(dt, freeze, sleeping),
    advanceSleepingCondition: (
      /** @type {number} */ dt,
      /** @type {number} */ before,
      /** @type {{ x: number, y: number }} */ at,
    ) => advanceSurvivalPressure(run, dt, before, dt > 0, at, dt > 0),
    /** @type {typeof run.igniteBesideTorch} */
    igniteBesideTorch: (x, y) => run.igniteBesideTorch(x, y),
    updateTime: () => run.updateTime(),
    beginWinterDay: () => run.beginWinterDay(),
    renderHud: () => run.renderHud(),
    survivalHud: () => run.survivalHud(),
    paintPack: () => run.paintPack(),
    /** @type {typeof run.writeSave} */
    writeSave: (force) => run.writeSave(force),
    /** @type {typeof run.setMessage} */
    setMessage: (msg) => run.setMessage(msg),
    /** @type {typeof run.sound} */
    sound: (...args) => run.sound(...args),
    /** @type {typeof run.sparks} */
    sparks: (...args) => run.sparks(...args),
    /** @type {typeof run.impact} */
    impact: (...args) => run.impact(...args),
    miningPulse: run.miningPulse,
    /** @type {typeof run.actionAt} */
    actionAt: (...args) => run.actionAt(...args),
    openTechTree: () => run.openTechTree(),
    /** @type {typeof run.openPack} */
    openPack: (id) => run.openPack(id),
    /** @type {typeof run.beginCraft} */
    beginCraft: (id) => run.beginCraft(id),
    /** @type {typeof run.stockCanPay} */
    stockCanPay: (cost) => run.stockCanPay(cost),
    /** @type {typeof run.stockPay} */
    stockPay: (cost) => run.stockPay(cost),
    /** @type {typeof run.availablePlanCost} */
    availablePlanCost: (plan, material) =>
      run.availablePlanCost(plan, material),
    /** @type {typeof run.unlockProblem} */
    unlockProblem: (tech, meta) => run.unlockProblem(tech, meta),
    /** @type {typeof run.campProjectDone} */
    campProjectDone: (id) => run.campProjectDone(id),
    survivalViews: run.survivalViews,
    /** @type {typeof run.iceFishingSpotAt} */
    iceFishingSpotAt: (cell) => run.iceFishingSpotAt(cell),
    /** @type {typeof run.fishAt} */
    fishAt: (spot) => run.fishAt(spot),
    /** @type {typeof run.layRaidIce} */
    layRaidIce: (cell) => run.layRaidIce(cell),
    nightGuests: () => run.nightGuests(),
    /** @type {typeof run.feedNightGuest} */
    feedNightGuest: (guest) => run.feedNightGuest(guest),
    /** @type {typeof run.examineSite} */
    examineSite: (cell, nearby) => run.examineSite(cell, nearby),
    /** @type {typeof run.attack} */
    attack: (dx, dy) => run.attack(dx, dy),
    /** @type {typeof run.attackable} */
    attackable: (enemy) => run.attackable(enemy),
    /** @type {typeof run.cultivatedAt} */
    cultivatedAt: (x, y) => run.cultivatedAt(x, y),
    /** @type {typeof run.canMatureSurvivalPlant} */
    canMatureSurvivalPlant: (plant) => run.canMatureSurvivalPlant(plant),
    /** @type {typeof run.wildPlantAt} */
    wildPlantAt: (x, y, tile, biome) => run.wildPlantAt(x, y, tile, biome),
    /** @type {typeof run.rockMaterial} */
    rockMaterial: (x, y, tile, biome) => run.rockMaterial(x, y, tile, biome),
    oreTypes: run.oreTypes,
    rockArt: run.rockArt,
    /** @type {typeof run.harvestResource} */
    harvestResource: (type) => run.harvestResource(type),
    /** @type {typeof run.harvestable} */
    harvestable: (type) => run.harvestable(type),
    /** @type {typeof run.dropGroundItems} */
    dropGroundItems: (at, items) => run.dropGroundItems(at, items),
    /** @type {typeof run.collectGroundItems} */
    collectGroundItems: (targetId) => run.collectGroundItems(targetId),
    /** @type {typeof run.updatePickupBar} */
    updatePickupBar: (receipts) => run.updatePickupBar(receipts),
    /** @type {typeof run.tendWildAnimal} */
    tendWildAnimal: (animal) => run.tendWildAnimal(animal),
    getWildlife: () => run.getWildlife(),
    getCraftJob: () => run.getCraftJob(),
    getChosenPlan: () => run.getChosenPlan(),
    heldQuickItem: () => run.heldQuickItem(),
    heldTool: () => run.heldTool(),
    heldMaterial: () => run.heldMaterial(),
    /** @param {string | undefined} id @param {{ x: number, y: number }} cell */
    activateMythTool: (id, cell) => activateMythTool(run, id, cell),
    clearAttackBuffer: () => {
      run.attackBuffer = 0;
    },
  }));
  return { canReachCell };
}
