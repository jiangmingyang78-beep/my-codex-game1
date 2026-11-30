import { collectPlantLights } from "../systems/survival/plantSystem.ts";
import { SIZE, rgb } from "./config.js";
import {
  VIEWPORT_WIDTH,
  createLightingPostFx,
  createSizedCanvas,
  radialInView,
} from "./lightingPostFx.js";

export { radialInView };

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

  const weakLightPaint = [
    null,
    rgb([130, 118, 145], 0.02),
    rgb([130, 118, 145], 0.04),
  ];
  const lampClips = new Map();
  let clipRevision = -1;
  let survivalLamps = [];
  let preparedHeatBase = null;
  let preparedHeatScale = Number.NaN;
  let preparedHeatLights = [];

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
    } = getState();
    const heat = survivalHeatSources();
    const scale = weatherMods.lightRadiusMult;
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
    const sources = preparedHeatLights.slice();
    for (const light of collectPlantLights(plantRegistry, SIZE)) {
      sources.push({
        ...light,
        id: `plant:${light.x},${light.y}`,
        color: light.plantId === "glow_cap" ? [110, 225, 255] : [255, 130, 70],
      });
    }
    const ambient = lightAt(survival.age % DAY_SECONDS).ambient[0];
    if (188 - ambient > 0) {
      sources.push({
        id: "player",
        x: tileCenter(player.x),
        y: tileCenter(player.y),
        radius: 62 * scale,
        color: [175, 197, 255],
      });
    }
    survivalGrid.invalidate(obstacleVersion);
    survivalGrid.sync((ambient - 85) / 10 - 12 * weatherMods.fogAlpha, sources);
    survivalGrid.syncElements(elementGrid);
    if (elementGrid.size) {
      for (const light of elementGrid.lights) {
        sources.push({ ...light, color: [238, 161, 85] });
      }
    }
    survivalLamps = sources;
    return survivalGrid;
  }

  function applyLighting() {
    const { survival } = getState();
    const camera = getCamera();
    const lighting = getLighting();
    const tick = getTick();
    lightCtx.globalCompositeOperation = "source-over";
    lightCtx.fillStyle = rgb(lighting.ambient);
    lightCtx.fillRect(0, 0, canvas.width, canvas.height);
    if (survival) {
      const grid = syncSurvivalLight();
      lightCtx.globalCompositeOperation = "lighter";
      lightCtx.save();
      lightCtx.beginPath();
      let glowPaint;
      let lastPaint;
      grid.forEachLitTile(spawnView(), (x, y, level) => {
        if (level > 2 && !glowPaint) {
          glowPaint = rgb([255, 184, 100], lighting.glow * 0.05);
        }
        const paint = level <= 2 ? weakLightPaint[level] : glowPaint;
        if (paint !== lastPaint) {
          lightCtx.fillStyle = paint;
          lastPaint = paint;
        }
        lightCtx.fillRect(x - camera.x, y - camera.y, SIZE, SIZE);
      });
      lightCtx.restore();
      if (clipRevision !== grid.revision) {
        lampClips.clear();
        clipRevision = grid.revision;
      }
      for (const lamp of survivalLamps) {
        const sx = lamp.x - camera.x;
        const sy = lamp.y - camera.y;
        if (!radialInView(sx, sy, lamp.radius)) continue;
        const strength =
          lighting.glow * (0.91 + 0.05 * Math.sin(tick * 8 + lamp.x));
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
