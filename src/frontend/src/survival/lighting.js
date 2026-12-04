import { currentPass } from "../render/lighting/SurvivalLightingBridge";
import { trackedSacredTrees } from "../systems/myth/sacredTrees.ts";
import { collectPlantLights } from "../systems/survival/plantSystem.ts";
import { winterPhase } from "../systems/survival/rhythm.js";
import { SIZE, rgb } from "./config.js";
import { folkloreLanternLights } from "./folkloreRuntime.js";
import {
  VIEWPORT_WIDTH,
  createLightingPostFx,
  createSizedCanvas,
  radialInView,
} from "./lightingPostFx.js";
import { mythGearLights } from "./mythGearRuntime.js";
import { ritualLightSources } from "./ritualFacilityRuntime.js";

import { createLitTilePainter } from "./litTilePainter.js";

const tileCenter = (pixel) => (Math.floor(pixel / SIZE) + 0.5) * SIZE;

export function createSurvivalLighting({
  canvas,
  ctx,
  DAY_SECONDS,
  survivalGrid,
  getState,
  getCamera,
  getLighting,
  getTick,
  lightAt,
  survivalHeatSources,
  spawnView,
}) {
  const lightLayer = createSizedCanvas(canvas.width, canvas.height);
  const lightCtx = lightLayer.getContext("2d");
  const postFx = createLightingPostFx({ canvas, ctx, getLighting });

  const paintLitTiles = createLitTilePainter();
  const lampClips = new Map();
  const sacredLights = new WeakMap();
  let clipRevision = -1;
  const survivalLamps = [];
  let previousAge = Number.NaN;
  let previousWeather;
  let previousOwner;
  let previousElementGrid;
  let previousElementRevision = -1;
  let previousObstacleVersion = -1;
  let previousX;
  let previousY;
  let preparedHeatBase = null;
  let preparedHeatScale = Number.NaN;
  let preparedHeatLights = [];
  let preparedElementLights = [];

  function buildLampClip(grid, lamp) {
    const clip = new Path2D();
    const reach = Math.ceil(lamp.radius / SIZE);
    const tx = Math.floor(lamp.x / SIZE);
    const ty = Math.floor(lamp.y / SIZE);
    for (let y = ty - reach; y <= ty + reach; y++) {
      for (let x = tx - reach; x <= tx + reach; x++) {
        if (grid.sourceVisible(lamp.id, x, y)) {
          clip.rect(x * SIZE, y * SIZE, SIZE, SIZE);
        }
      }
    }
    return clip;
  }

  function syncSurvivalLight() {
    const {
      survival,
      player,
      weatherMods,
      plantRegistry,
      elementGrid,
      obstacleVersion,
      dailyClock,
    } = getState();
    const heat = survivalHeatSources();
    const scale = weatherMods.lightRadiusMult;
    const tx = tileCenter(player.x);
    const ty = tileCenter(player.y);
    if (
      previousOwner === survival &&
      previousAge === survival.age &&
      previousWeather === weatherMods &&
      previousX === tx &&
      previousY === ty &&
      preparedHeatBase === heat &&
      previousElementGrid === elementGrid &&
      previousElementRevision === elementGrid.lightRevision &&
      previousObstacleVersion === obstacleVersion
    )
      return survivalGrid;
    previousOwner = survival;
    previousAge = survival.age;
    previousWeather = weatherMods;
    previousX = tx;
    previousY = ty;
    if (
      previousElementGrid !== elementGrid ||
      previousElementRevision !== elementGrid.lightRevision
    ) {
      preparedElementLights = Array.from(elementGrid.lights, (light) => ({
        ...light,
        color: [238, 161, 85],
      }));
    }
    previousElementGrid = elementGrid;
    previousElementRevision = elementGrid.lightRevision;
    previousObstacleVersion = obstacleVersion;
    if (preparedHeatBase !== heat || preparedHeatScale !== scale) {
      preparedHeatBase = heat;
      preparedHeatScale = scale;
      preparedHeatLights = heat.map((light) => ({
        ...light,
        id: `fire:${light.x},${light.y}`,
        radius: Math.round(light.radius * scale),
        color: [255, 176, 82],
      }));
    }
    const sources = survivalLamps;
    sources.length = 0;
    ritualLightSources(survival, sources);
    mythGearLights(survival, player, sources);
    folkloreLanternLights(
      survival,
      dailyClock,
      survival.age % DAY_SECONDS,
      sources,
    );
    for (const light of preparedHeatLights) sources.push(light);
    for (const light of collectPlantLights(plantRegistry, SIZE)) {
      sources.push({
        ...light,
        id: `plant:${light.x},${light.y}`,
        color: light.plantId === "glow_cap" ? [110, 225, 255] : [255, 130, 70],
      });
    }
    const night =
      winterPhase(dailyClock, survival.age % DAY_SECONDS) === "night";
    for (const tree of trackedSacredTrees(plantRegistry, survival.age)) {
      const warmth = tree.plantId === "fusang_sapling" && !night;
      const bloom = tree.plantId === "parijata_tree" && night;
      const spirit = tree.plantId === "kodama_cedar" && night;
      if (!warmth && !bloom && !spirit) continue;
      let light = sacredLights.get(tree);
      if (!light) {
        light = {
          id: `sacred:${tree.key}`,
          x: (tree.tx + 0.5) * SIZE,
          y: (tree.ty + 0.5) * SIZE,
          radius: spirit ? 18 : 42,
          color: warmth ? [255, 152, 62] : [154, 200, 255],
        };
        sacredLights.set(tree, light);
      }
      sources.push(light);
    }
    const ambient = lightAt(survival.age % DAY_SECONDS).ambient[0];
    if (188 - ambient > 0) {
      sources.push({
        id: "player",
        x: tx,
        y: ty,
        radius: 62 * scale,
        color: [175, 197, 255],
      });
    }
    survivalGrid.invalidate(obstacleVersion);
    survivalGrid.sync((ambient - 85) / 10 - 12 * weatherMods.fogAlpha, sources);
    survivalGrid.syncElements(elementGrid);
    for (const light of preparedElementLights) sources.push(light);
    return survivalGrid;
  }

  function applyLighting() {
    const { survival, reducedMotion } = getState();
    const camera = getCamera();
    const lighting = getLighting();
    const tick = getTick();
    const grid = survival ? syncSurvivalLight() : null;
    if (
      survival &&
      currentPass(ctx)?.light(
        survivalLamps,
        camera,
        tick,
        lighting.ambient,
        lighting.glow,
        reducedMotion,
      )
    )
      return;
    lightCtx.globalCompositeOperation = "source-over";
    lightCtx.fillStyle = rgb(lighting.ambient);
    lightCtx.fillRect(0, 0, canvas.width, canvas.height);
    if (grid) {
      lightCtx.globalCompositeOperation = "lighter";
      paintLitTiles(lightCtx, grid, spawnView(), lighting.glow);
      if (clipRevision !== grid.revision) {
        lampClips.clear();
        clipRevision = grid.revision;
      }
      for (const lamp of survivalLamps) {
        const sx = lamp.x - camera.x;
        const sy = lamp.y - camera.y;
        if (!radialInView(sx, sy, lamp.radius)) continue;
        const pulse = reducedMotion ? 0 : 0.05 * Math.sin(tick * 8 + lamp.x);
        const strength = lighting.glow * (0.91 + pulse);
        let clip = lampClips.get(lamp.id);
        if (!clip) {
          clip = buildLampClip(grid, lamp);
          lampClips.set(lamp.id, clip);
        }
        lightCtx.save();
        lightCtx.translate(-camera.x, -camera.y);
        lightCtx.clip(clip);
        lightCtx.translate(camera.x, camera.y);
        postFx.radial(lightCtx, sx, sy, lamp.radius, lamp.color, strength);
        lightCtx.restore();
      }
    }
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(lightLayer, 0, 0);
    ctx.globalCompositeOperation = "screen";
    postFx.radial(
      ctx,
      lighting.sx > 0 ? VIEWPORT_WIDTH : 0,
      0,
      300,
      lighting.sky,
      0.115,
    );
    ctx.restore();
  }

  return { ...postFx, syncSurvivalLight, applyLighting };
}
