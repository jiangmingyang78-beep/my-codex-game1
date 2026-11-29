import { collectPlantLights } from "../systems/survival/plantSystem.ts";
import { SIZE, clamp, rgb } from "./config.js";

const viewportWidth = 384;
const viewportHeight = 224;
const bloomDownsample = 4;
const bloomWidth = viewportWidth / bloomDownsample;
const bloomHeight = viewportHeight / bloomDownsample;
const haloSize = 128;
const haloChannelBucket = (value) => Math.round(value / 6);
const tileCenter = (pixel) => (Math.floor(pixel / SIZE) + 0.5) * SIZE;

const haloStops = [
  [0, 1],
  [0.12, 0.84],
  [0.28, 0.58],
  [0.46, 0.34],
  [0.64, 0.17],
  [0.82, 0.06],
  [1, 0],
];

function createSizedCanvas(width, height) {
  const surface = document.createElement("canvas");
  surface.width = width;
  surface.height = height;
  return surface;
}

function createCenteredGradient(ctx, width, height, innerRadius, outerRadius) {
  const x = width / 2;
  const y = height / 2;
  return ctx.createRadialGradient(x, y, innerRadius, x, y, outerRadius);
}

function fillGradient(ctx, gradient, stops, colorAt, width, height) {
  for (const [offset, alpha] of stops) {
    gradient.addColorStop(offset, colorAt(alpha));
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

export const radialInView = (x, y, r) =>
  !(x + r < 0 || x - r > viewportWidth || y + r < 0 || y - r > viewportHeight);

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

  // Halos are rendered once per colour and stamped with drawImage, so no gradients are built per frame.
  const haloCache = new Map();
  // Bloom, vignette and day-night grade: all built from cached offscreen canvases.
  const bloomCanvas = createSizedCanvas(bloomWidth, bloomHeight);
  const bloomCtx = bloomCanvas.getContext("2d");
  const supportsBloomFilter = "filter" in bloomCtx;
  const bloomFilter = supportsBloomFilter
    ? "brightness(.7) contrast(2.4) blur(.6px)"
    : "none";
  const bloomBaseAlpha = supportsBloomFilter ? 0.5 : 0.07;
  const vignetteCanvas = createSizedCanvas(viewportWidth, viewportHeight);
  {
    const g = vignetteCanvas.getContext("2d");
    const grad = createCenteredGradient(
      g,
      viewportWidth,
      viewportHeight,
      70,
      250,
    );
    fillGradient(
      g,
      grad,
      [
        [0, 0],
        [0.35, 0.04],
        [0.6, 0.16],
        [0.82, 0.36],
        [1, 0.6],
      ],
      (alpha) => `rgba(5,8,16,${alpha})`,
      viewportWidth,
      viewportHeight,
    );
  }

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

  function castShadow(x, y, width, height, scale = 1) {
    const lighting = getLighting();
    const x2 = x + Math.round(lighting.sx * scale);
    const y2 = y + Math.round(lighting.sy * scale);
    const halfWidth = width / 2;
    ctx.fillStyle = `rgba(8,14,27,${lighting.shade})`;
    ctx.beginPath();
    ctx.moveTo(Math.round(x - halfWidth), Math.round(y));
    ctx.lineTo(Math.round(x2 - halfWidth), Math.round(y2));
    ctx.lineTo(Math.round(x2 + halfWidth), Math.round(y2 + height));
    ctx.lineTo(Math.round(x + halfWidth), Math.round(y + height));
    ctx.closePath();
    ctx.fill();
  }

  function haloSprite(color) {
    const key = `${haloChannelBucket(color[0])},${haloChannelBucket(color[1])},${haloChannelBucket(color[2])}`;
    const cached = haloCache.get(key);
    if (cached) return cached;

    if (haloCache.size > 90) haloCache.clear();
    const halo = createSizedCanvas(haloSize, haloSize);
    const g = halo.getContext("2d");
    const grad = createCenteredGradient(g, haloSize, haloSize, 0, haloSize / 2);
    const rgbPrefix = color.map(Math.round).join(",");
    fillGradient(
      g,
      grad,
      haloStops,
      (a) => `rgba(${rgbPrefix},${a})`,
      haloSize,
      haloSize,
    );
    haloCache.set(key, halo);
    return halo;
  }

  function radial(context, x, y, r, color, strength) {
    if (!radialInView(x, y, r)) return;
    const previous = context.globalAlpha;
    context.globalAlpha = previous * Math.min(1, strength);
    context.imageSmoothingEnabled = true;
    context.drawImage(haloSprite(color), x - r, y - r, 2 * r, 2 * r);
    context.globalAlpha = previous;
  }

  function postProcess() {
    const lighting = getLighting();
    const dark = clamp((190 - lighting.ambient[0]) / 110, 0, 1);
    bloomCtx.globalCompositeOperation = "copy";
    bloomCtx.imageSmoothingEnabled = true;
    bloomCtx.filter = bloomFilter;
    bloomCtx.drawImage(canvas, 0, 0, bloomWidth, bloomHeight);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = bloomBaseAlpha + dark * 0.12;
    ctx.drawImage(bloomCanvas, 0, 0, viewportWidth, viewportHeight);
    ctx.globalCompositeOperation = "soft-light";
    ctx.globalAlpha = 0.2 + dark * 0.2;
    ctx.fillStyle = rgb(lighting.sky);
    ctx.fillRect(0, 0, viewportWidth, viewportHeight);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 0.6 + dark * 0.3;
    ctx.drawImage(vignetteCanvas, 0, 0);
    ctx.restore();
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
      for (const light of elementGrid.lights)
        sources.push({ ...light, color: [238, 161, 85] });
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
          clip = new Path2D();
          const reach = Math.ceil(lamp.radius / SIZE);
          const tx = Math.floor(lamp.x / SIZE);
          const ty = Math.floor(lamp.y / SIZE);
          const minX = tx - reach;
          const maxX = tx + reach;
          const maxY = ty + reach;
          for (let y = ty - reach; y <= maxY; y++) {
            for (let x = minX; x <= maxX; x++) {
              if (grid.sourceVisible(lamp.id, x, y))
                clip.rect(x * SIZE, y * SIZE, SIZE, SIZE);
            }
          }
          lampClips.set(lamp.id, clip);
        }
        lightCtx.save();
        lightCtx.translate(-camera.x, -camera.y);
        lightCtx.clip(clip);
        lightCtx.translate(camera.x, camera.y);
        radial(lightCtx, sx, sy, lamp.radius, lamp.color, strength);
        lightCtx.restore();
      }
    }
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(lightLayer, 0, 0);
    ctx.globalCompositeOperation = "screen";
    radial(
      ctx,
      lighting.sx > 0 ? viewportWidth : 0,
      0,
      300,
      lighting.sky,
      0.115,
    );
    ctx.restore();
  }

  return {
    castShadow,
    haloSprite,
    radial,
    postProcess,
    syncSurvivalLight,
    applyLighting,
  };
}
