import { clamp, rgb } from "./config.js";

export const VIEWPORT_WIDTH = 384;
const VIEWPORT_HEIGHT = 224;
const BLOOM_DOWNSAMPLE = 4;
const BLOOM_WIDTH = VIEWPORT_WIDTH / BLOOM_DOWNSAMPLE;
const BLOOM_HEIGHT = VIEWPORT_HEIGHT / BLOOM_DOWNSAMPLE;
const HALO_SIZE = 128;

const haloStops = [
  [0, 1],
  [0.12, 0.84],
  [0.28, 0.58],
  [0.46, 0.34],
  [0.64, 0.17],
  [0.82, 0.06],
  [1, 0],
];

const vignetteStops = [
  [0, 0],
  [0.35, 0.04],
  [0.6, 0.16],
  [0.82, 0.36],
  [1, 0.6],
];

export function createSizedCanvas(width, height) {
  const surface = document.createElement("canvas");
  surface.width = width;
  surface.height = height;
  return surface;
}

function fillRadial(ctx, width, height, innerR, outerR, stops, colorAt) {
  const grad = ctx.createRadialGradient(
    width / 2,
    height / 2,
    innerR,
    width / 2,
    height / 2,
    outerR,
  );
  for (const [offset, alpha] of stops) {
    grad.addColorStop(offset, colorAt(alpha));
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

export const radialInView = (x, y, r) =>
  !(
    x + r < 0 ||
    x - r > VIEWPORT_WIDTH ||
    y + r < 0 ||
    y - r > VIEWPORT_HEIGHT
  );

export function createLightingPostFx({ canvas, ctx, getLighting }) {
  const haloCache = new Map();
  const bloomCanvas = createSizedCanvas(BLOOM_WIDTH, BLOOM_HEIGHT);
  const bloomCtx = bloomCanvas.getContext("2d");
  const hasFilter = "filter" in bloomCtx;
  const bloomFilter = hasFilter
    ? "brightness(.7) contrast(2.4) blur(.6px)"
    : "none";
  const bloomBaseAlpha = hasFilter ? 0.5 : 0.07;

  const vignetteCanvas = createSizedCanvas(VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
  fillRadial(
    vignetteCanvas.getContext("2d"),
    VIEWPORT_WIDTH,
    VIEWPORT_HEIGHT,
    70,
    250,
    vignetteStops,
    (alpha) => `rgba(5,8,16,${alpha})`,
  );

  let shadowShade;
  let shadowColor;
  function castShadow(x, y, width, height, scale = 1) {
    const lighting = getLighting();
    const x2 = x + Math.round(lighting.sx * scale);
    const y2 = y + Math.round(lighting.sy * scale);
    const hw = width / 2;
    if (shadowColor === undefined || shadowShade !== lighting.shade) {
      shadowShade = lighting.shade;
      shadowColor = `rgba(8,14,27,${shadowShade})`;
    }
    ctx.fillStyle = shadowColor;
    ctx.beginPath();
    ctx.moveTo(Math.round(x - hw), Math.round(y));
    ctx.lineTo(Math.round(x2 - hw), Math.round(y2));
    ctx.lineTo(Math.round(x2 + hw), Math.round(y2 + height));
    ctx.lineTo(Math.round(x + hw), Math.round(y + height));
    ctx.closePath();
    ctx.fill();
  }

  function haloSprite(color) {
    const b = (v) => Math.round(v / 6);
    const key = `${b(color[0])},${b(color[1])},${b(color[2])}`;
    const cached = haloCache.get(key);
    if (cached) return cached;
    if (haloCache.size > 90) haloCache.clear();
    const halo = createSizedCanvas(HALO_SIZE, HALO_SIZE);
    const prefix = color.map(Math.round).join(",");
    fillRadial(
      halo.getContext("2d"),
      HALO_SIZE,
      HALO_SIZE,
      0,
      HALO_SIZE / 2,
      haloStops,
      (a) => `rgba(${prefix},${a})`,
    );
    haloCache.set(key, halo);
    return halo;
  }

  function radial(context, x, y, r, color, strength) {
    if (!radialInView(x, y, r)) return;
    const prev = context.globalAlpha;
    context.globalAlpha = prev * Math.min(1, strength);
    context.imageSmoothingEnabled = true;
    context.drawImage(haloSprite(color), x - r, y - r, 2 * r, 2 * r);
    context.globalAlpha = prev;
  }

  function postProcess() {
    const lighting = getLighting();
    const dark = clamp((190 - lighting.ambient[0]) / 110, 0, 1);
    bloomCtx.globalCompositeOperation = "copy";
    bloomCtx.imageSmoothingEnabled = true;
    bloomCtx.filter = bloomFilter;
    bloomCtx.drawImage(canvas, 0, 0, BLOOM_WIDTH, BLOOM_HEIGHT);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = bloomBaseAlpha + dark * 0.12;
    ctx.drawImage(bloomCanvas, 0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
    ctx.globalCompositeOperation = "soft-light";
    ctx.globalAlpha = 0.2 + dark * 0.2;
    ctx.fillStyle = rgb(lighting.sky);
    ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 0.6 + dark * 0.3;
    ctx.drawImage(vignetteCanvas, 0, 0);
    ctx.restore();
  }

  return { castShadow, haloSprite, radial, postProcess };
}
