import { FenceMasks } from "../systems/survival/fenceMasks.ts";
import { createFarmActionDispatch } from "./farmActionDispatch.js";
import { createFarmBuildingTools } from "./farmBuildingTools.js";
import { createFarmCareAndFood } from "./farmCareAndFood.js";
import { createFarmCoordinates } from "./farmCoordinates.js";
import { createFarmCultivatedTools } from "./farmCultivatedTools.js";
import { createFarmHandActions } from "./farmHandActions.js";
import { createFarmHarvest } from "./farmHarvest.js";
import { createFarmPlacement } from "./farmPlacement.js";
import { createFarmPointer } from "./farmPointer.js";
import { createFarmTerrainTools } from "./farmTerrainTools.js";

export function createFarmingAndActions(deps) {
  const bindings = {};
  for (const key of [
    "$",
    "canvas",
    "getSurvivalCamp",
    "getWell",
    "world",
    "removedResources",
    "tuning",
    "rates",
    "contentById",
    "henId",
    "plotId",
    "wheatCropId",
    "stockLabels",
    "provisions",
    "plans",
    "recipes",
    "wildPlants",
    "survivalStockKey",
    "DAY_SECONDS",
    "getState",
    "setWeatherMods",
    "setDayTime",
    "setEmberBrazierTime",
    "incrementObstacleVersion",
    "clearWildlifeSector",
    "clearRaidPaths",
    "invalidateHeatSources",
    "invalidateMiniLayer",
    "clearVisibleCells",
    "invalidateEdge",
    "containsTile",
    "clearAt",
    "terrainTile",
    "biomeAt",
    "groundTile",
    "isSurvivalNearWater",
    "getSurvivalTerrainTag",
    "survivalElementStep",
    "advanceSleepingCondition",
    "igniteBesideTorch",
    "updateTime",
    "beginWinterDay",
    "renderHud",
    "survivalHud",
    "paintPack",
    "writeSave",
    "setMessage",
    "sound",
    "sparks",
    "impact",
    "miningPulse",
    "actionAt",
    "openTechTree",
    "openPack",
    "beginCraft",
    "stockCanPay",
    "stockPay",
    "availablePlanCost",
    "unlockProblem",
    "campProjectDone",
    "survivalViews",
    "iceFishingSpotAt",
    "fishAt",
    "layRaidIce",
    "nightGuests",
    "feedNightGuest",
    "examineSite",
    "attack",
    "attackable",
    "cultivatedAt",
    "wildPlantAt",
    "rockMaterial",
    "oreTypes",
    "rockArt",
    "harvestResource",
    "harvestable",
    "dropGroundItems",
    "collectGroundItems",
    "tendWildAnimal",
    "getWildlife",
    "getCraftJob",
    "getChosenPlan",
    "heldQuickItem",
    "heldTool",
    "heldMaterial",
    "activateMythTool",
    "clearAttackBuffer",
  ]) {
    bindings[key] = deps[key];
  }

  const actionState = {
    naturalHits: new Map(),
    fenceMasks: new FenceMasks(),
    pointerCell: null,
    pointerTool: null,
    mousePosition: null,
    pointerPress: null,
    nextWork: 0,
  };
  // Connect the private action factories after construction, before exposing any callbacks.
  const links = {};
  const coordinates = createFarmCoordinates(bindings, actionState);
  Object.assign(links, coordinates);
  Object.assign(links, createFarmPlacement(bindings, actionState, links));
  Object.assign(links, createFarmPointer(bindings, actionState, links));
  Object.assign(links, createFarmActionDispatch(bindings, actionState, links));
  Object.assign(
    links,
    createFarmCultivatedTools(bindings, actionState, links, deps),
  );
  Object.assign(links, createFarmTerrainTools(bindings, actionState, links));
  Object.assign(links, createFarmBuildingTools(bindings, actionState, links));
  Object.assign(links, createFarmHarvest(bindings, links, deps));
  Object.assign(links, createFarmHandActions(bindings, links));
  Object.assign(links, createFarmCareAndFood(bindings, links));
  return {
    canReachCell: coordinates.canReachCell,
    canvasWorldPoint: links.canvasWorldPoint,
    worldCell: links.worldCell,
    canvasTile: links.canvasTile,
    hoverCell: links.hoverCell,
    facingCell: links.facingCell,
    interactCell: links.interactCell,
    clearPointer: links.clearPointer,
    clearGameplayInput: links.clearGameplayInput,
    sameTile: links.sameTile,
    say: links.say,
    onGrass: links.onGrass,
    farmable: links.farmable,
    buildingBlocks: links.buildingBlocks,
    featureAt: links.featureAt,
    cellOverlaps: links.cellOverlaps,
    checkBuildPlacement: links.checkBuildPlacement,
    tapTerrain: links.tapTerrain,
    secondaryTerrainAction: links.secondaryTerrainAction,
    tappedTerrainAction: links.tappedTerrainAction,
    pointedEnemy: links.pointedEnemy,
    attackToward: links.attackToward,
    tillable: links.tillable,
    ripeCrop: links.ripeCrop,
    heldTerrainAction: links.heldTerrainAction,
    holdTerrain: links.holdTerrain,
    holdPointer: links.holdPointer,
    actSurvival: links.actSurvival,
    dropCultivatedItems: links.dropCultivatedItems,
    harvestCrops: links.harvestCrops,
    harvestPlant: links.harvestPlant,
    interactWithHand: links.interactWithHand,
    careFor: links.careFor,
    consumeProvision: links.consumeProvision,
    eat: links.eat,
    progressAnimal: links.progressAnimal,
    fenceNeighbors: links.fenceNeighbors,
    cancelPointerAction: links.cancelPointerAction,
    getPointerPress: () => actionState.pointerPress,
    setPointerPress: (nextPress) => {
      actionState.pointerPress = nextPress;
    },
    setMousePosition: (pos) => {
      actionState.mousePosition = pos;
    },
    setPointerSelection: (cell, tool) => {
      actionState.pointerCell = cell;
      actionState.pointerTool = tool;
    },
    consumePointerTool: () => {
      const tool = actionState.pointerTool;
      actionState.pointerTool = null;
      return tool;
    },
    clearPointerCell: () => {
      actionState.pointerCell = null;
    },
    resetNextWork: () => {
      actionState.nextWork = 0;
    },
    clearNaturalHits: () => actionState.naturalHits.clear(),
    getNaturalHits: () => actionState.naturalHits,
  };
}
