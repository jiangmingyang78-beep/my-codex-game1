import { createSealRunes } from "./characterSprites.js";
import { createRendererCursor } from "./rendererCursor.js";
import {
  createRendererEnemies,
  createRendererWildlife,
} from "./rendererEnemies.js";
import { createRendererFrame } from "./rendererFrame.js";
import { createRendererFrameActors } from "./rendererFrameActors.js";
import { createRendererGroundItems } from "./rendererGroundItems.js";
import { bounceArc } from "./rendererGroundItems.js";
import { createRendererHero } from "./rendererHero.js";
import { createRendererHeroTools } from "./rendererHeroTools.js";
import {
  createRendererPrimitives,
  createRendererScreen,
  createRendererWeatherFx,
} from "./rendererPrimitives.js";
import { createRendererStructures } from "./rendererStructures.js";
import { createRendererSurvivalActors } from "./rendererSurvivalActors.js";
import { createRendererTerrain } from "./rendererTerrain.js";
import { createRendererWorldScenery } from "./rendererWorldScenery.js";

export function createSurvivalRenderer(deps) {
  const actionState = {
    sealRunes: createSealRunes(deps.altars),
    visibleCells: null,
    camSX: null,
    camSY: null,
  };
  const links = {};
  Object.assign(links, createRendererPrimitives(deps, actionState));
  Object.assign(links, createRendererTerrain(deps, links));
  Object.assign(links, createRendererHeroTools(deps, links));
  Object.assign(links, createRendererHero(deps, links));
  Object.assign(links, createRendererEnemies(deps, links));
  Object.assign(links, createRendererWeatherFx(deps, links));
  Object.assign(links, createRendererCursor(deps, actionState, links));
  Object.assign(links, createRendererGroundItems(deps, links));
  Object.assign(links, createRendererStructures(deps, links));
  Object.assign(links, createRendererWildlife(deps, links));
  Object.assign(links, createRendererSurvivalActors(deps, links));
  Object.assign(links, createRendererWorldScenery(deps, links));
  Object.assign(links, createRendererFrameActors(deps, links));
  Object.assign(links, createRendererScreen(deps, links));
  Object.assign(links, createRendererFrame(deps, actionState, links));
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
