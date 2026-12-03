import { createSealRunes } from "./characterSprites.js";
import { createRendererCursor } from "./rendererCursor.js";
import { createRendererEnemies } from "./rendererEnemies.js";
import { createRendererFrame } from "./rendererFrame.js";
import { createRendererFrameActors } from "./rendererFrameActors.js";
import { createRendererGroundItems } from "./rendererGroundItems.js";
import { bounceArc } from "./rendererGroundItems.js";
import { createRendererHero } from "./rendererHero.js";
import { createRendererHeroTools } from "./rendererHeroTools.js";
import { createRendererPrimitives } from "./rendererPrimitives.js";
import { createRendererScreen } from "./rendererScreen.js";
import { createRendererStructures } from "./rendererStructures.js";
import { createRendererSurvivalActors } from "./rendererSurvivalActors.js";
import { createRendererTerrain } from "./rendererTerrain.js";
import { createRendererWeatherFx } from "./rendererWeatherFx.js";
import { createRendererWildlife } from "./rendererWildlife.js";
import { createRendererWorldScenery } from "./rendererWorldScenery.js";

export function createSurvivalRenderer(deps) {
  const bindings = {};
  for (const key of [
    "ctx",
    "drawCoverage",
    "basinFogEnabled",
    "clearCombatPath",
    "terrainCacheEnabled",
    "canvas",
    "camp",
    "getWell",
    "altars",
    "gate",
    "core",
    "enemyProjectiles",
    "enemyAoeZones",
    "tuning",
    "contentId",
    "paintElementRect",
    "survivalViews",
    "weatherRenderer",
    "rainArt",
    "wildPlants",
    "oreTypes",
    "rockArt",
    "plantArt",
    "cultivatedPlantArt",
    "cultivatedPlantStages",
    "wildAnimalArt",
    "wildSpeciesById",
    "getState",
    "unloadDistantChunks",
    "containsTile",
    "mainCampCircle",
    "terrainTile",
    "biomeAt",
    "spawnView",
    "drawRaidMarker",
    "applyLighting",
    "postProcess",
    "drawParticles",
    "castShadow",
    "campProjectDone",
    "campProjectPoint",
    "drawCampProject",
    "fenceNeighbors",
    "getTerrainHelpers",
    "windAt",
    "iceFishingSpotAt",
    "rockMaterial",
    "wildPlantAt",
    "veinAt",
    "cultivatedAt",
    "harvestResource",
    "harvestable",
    "canReachCell",
    "hoverCell",
    "facingCell",
    "canvasTile",
    "heldQuickItem",
    "heldTool",
    "heldMaterial",
    "getChosenPlan",
    "checkBuildPlacement",
    "loadout",
    "combatWeapon",
    "target",
    "shieldRaised",
    "drawArrows",
    "addGearActors",
    "drawMini",
    "resetMiniClock",
    "nightGuests",
    "getCampCritters",
    "getCritterWork",
    "getCritterGiftBubble",
    "getFishingState",
    "drawFishingSplash",
    "getCraftJob",
    "getNaturalHits",
    "getDropMotion",
    "getWildlife",
    "getPointerPress",
  ]) {
    bindings[key] = deps[key];
  }

  const actionState = {
    sealRunes: createSealRunes(bindings.altars),
    visibleCells: null,
    camSX: null,
    camSY: null,
  };
  const links = {};
  Object.assign(links, createRendererPrimitives(bindings, actionState));
  Object.assign(links, createRendererTerrain(bindings, links));
  Object.assign(links, createRendererHeroTools(bindings, links));
  Object.assign(links, createRendererHero(bindings, links));
  Object.assign(links, createRendererEnemies(bindings, links));
  Object.assign(links, createRendererWeatherFx(bindings, links));
  Object.assign(links, createRendererCursor(bindings, actionState, links));
  Object.assign(links, createRendererGroundItems(bindings, links));
  Object.assign(links, createRendererStructures(bindings, links));
  Object.assign(links, createRendererWildlife(bindings, links));
  Object.assign(links, createRendererSurvivalActors(bindings, links));
  Object.assign(links, createRendererWorldScenery(bindings, links));
  Object.assign(links, createRendererFrameActors(bindings, links));
  Object.assign(links, createRendererScreen(bindings, links));
  Object.assign(links, createRendererFrame(bindings, actionState, links));
  return {
    rect: links.rect,
    sprite: links.sprite,
    tiles: links.tiles,
    shadow: links.shadow,
    altarDraw: links.altarDraw,
    gateDraw: links.gateDraw,
    startAction: links.startAction,
    actionAt: links.actionAt,
    heldWeapon: links.heldWeapon,
    hero: links.hero,
    drawSeedTelegraph: links.drawSeedTelegraph,
    drawEnemyThreats: links.drawEnemyThreats,
    drawEnemy: links.drawEnemy,
    drawImpactRings: links.drawImpactRings,
    landRain: links.landRain,
    squashed: links.squashed,
    drawBuildBounce: links.drawBuildBounce,
    inView: links.inView,
    visibleSurvivalCells: links.visibleSurvivalCells,
    clearVisibleCells: () => {
      actionState.visibleCells = null;
    },
    bounceArc,
    drawGroundItems: links.drawGroundItems,
    drawStructure: links.drawStructure,
    drawAnimal: links.drawAnimal,
    drawWildAnimal: links.drawWildAnimal,
    drawCultivatedPlant: links.drawCultivatedPlant,
    addSurvivalActors: links.addSurvivalActors,
    drawFencePreview: links.drawFencePreview,
    drawTileCursor: links.drawTileCursor,
    draw: links.draw,
    resetCamera: () => {
      actionState.camSX = null;
      actionState.camSY = null;
    },
  };
}
