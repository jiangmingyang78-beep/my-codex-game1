import quarryArt from "../data/survivalQuarryArt.json";
import terrainData from "../data/survivalTerrain.json";
import {
  createSurvivalFenceArt,
  createSurvivalWheatArt,
} from "../game/textures/survivalFarmArt.ts";
import { createSurvivalShoreArt } from "../game/textures/survivalShoreArt.ts";
import { createStructureArt } from "../game/textures/survivalStructureArt.ts";
import { pixelArt, shiftColor, toHex } from "./colorAndPixelArt.js";
import { hash } from "./config.js";
import { createTerrainField } from "./terrainField.js";
import { createTreeSprites } from "./treeSprites.js";

const { bayer, waterRamp, waterThresholds, tuftBlades, flameHeights } =
  terrainData;

const cached = (map, key, make) =>
  map.get(key) ?? map.set(key, make()).get(key);

export const makeCanvas = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

const px = (g, color, x, y, w = 1, h = 1) => {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
};

const plainPixelArt = (pattern, palette) =>
  pixelArt(pattern, palette, 0, 0, 0, false).image;

/** @typedef {import("../game/textures/survivalTreeArt").TreeSheet} TreeSheet */

export const tone = (color, amt) => toHex(shiftColor(color, amt));

export function createTerrainSprites({
  ctx,
  getTick,
  windAt,
  containsTile,
  terrainTile,
  biomeAt,
  iceFishingSpotAt,
  treeSheet = /** @type {TreeSheet | null} */ (null),
  structureSheet = /** @type {import("../game/textures/survivalStructureArt").StructureSheet | null} */ (
    null
  ),
}) {
  const texCache = new Map();
  const drawShores = createSurvivalShoreArt(plainPixelArt, makeCanvas);
  const wheatStages = createSurvivalWheatArt(plainPixelArt);
  const structureArt = createStructureArt(makeCanvas, structureSheet);
  const fenceTexture = createSurvivalFenceArt(makeCanvas, structureArt);

  const groundTexture = (land, detail, floor, variant) =>
    cached(texCache, `g|${land}|${detail}|${floor}|${variant}`, () => {
      if (floor === 9) {
        const wall =
          quarryArt.wall.forms[variant % quarryArt.wall.forms.length];
        return plainPixelArt(wall, quarryArt.wall.palette);
      }
      if (floor === 3) {
        const gravel = quarryArt.gravel[variant % quarryArt.gravel.length];
        return plainPixelArt(gravel, {
          r: land,
          h: detail,
          s: tone(land, -0.18),
          d: tone(land, -0.34),
        });
      }
      const c = makeCanvas(16, 16);
      const g = c.getContext("2d");
      const lt = [tone(land, 0.06), tone(land, 0.12)];
      const dk = [tone(land, -0.09), tone(land, -0.17)];
      const seed =
        variant * 977 + land.charCodeAt(2) * 31 + land.charCodeAt(4) * 7;
      px(g, land, 0, 0, 16, 16);
      for (let p = 0; p < 3; p++) {
        const cx = hash(seed, p, 1) * 16;
        const cy = hash(seed, p, 2) * 16;
        const rad = 3.4 + hash(seed, p, 3) * 3.2;
        const palette = hash(seed, p, 4) > 0.42 ? lt : dk;
        for (let y = 0; y < 16; y++) {
          for (let x = 0; x < 16; x++) {
            const dx = Math.min(Math.abs(x - cx), 16 - Math.abs(x - cx));
            const dy = Math.min(Math.abs(y - cy), 16 - Math.abs(y - cy));
            const level = 1 - Math.hypot(dx, dy * 1.25) / rad;
            if (level <= 0) continue;
            if (level > 0.62) px(g, palette[1], x, y);
            else if (level > 0.12 + (bayer[y & 3][x & 3] / 16) * 0.5)
              px(g, palette[0], x, y);
          }
        }
      }
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const v = hash(x, y, seed);
          if (v < 0.045) px(g, lt[0], x, y);
          else if (v > 0.955) px(g, dk[0], x, y);
        }
      }
      const bright = tone(detail, 0.22);
      for (let i = 0; i < 3; i++) {
        const xMax = floor === 4 ? 11 : 13;
        const yMin = floor === 4 ? 2 : 3;
        const x = 1 + Math.floor(hash(seed, i, 5) * xMax);
        const y = yMin + Math.floor(hash(seed, i, 6) * (floor === 4 ? 12 : 11));
        if (floor === 4) {
          px(g, detail, x, y, 3, 1);
          px(g, bright, x, y, 1, 1);
          px(g, dk[0], x + 1, y + 1, 2, 1);
        } else {
          px(g, dk[0], x, y + 1, 1, 1);
          px(g, detail, x, y - 1, 1, 2);
          px(g, bright, x, y - 1, 1, 1);
          if (i === 0) {
            px(g, detail, x + 2, y, 1, 1);
            px(g, bright, x + 2, y - 1, 1, 1);
          }
        }
      }
      return c;
    });

  // The two accent variants share the same 16×16 wave for each phase.
  const waterPhases = [];
  function buildWaterPhase(frame) {
    const indices = new Uint8Array(16 * 16);
    const ph = (frame * Math.PI) / 2;
    for (let y = 0; y < 16; y++) {
      const rowA = y * 0.3927;
      const rowB = y * 1.1781;
      const dither = bayer[y & 3];
      for (let x = 0; x < 16; x++) {
        const wave =
          Math.sin(x * 0.7854 + rowA + ph) +
          0.8 * Math.sin(-x * 0.3927 + rowB + ph * 2 + 1.3);
        const t = wave + (dither[x & 3] / 16 - 0.5) * 0.55;
        let idx = 0;
        while (idx < 4 && t > waterThresholds[idx]) idx++;
        indices[y * 16 + x] = idx;
      }
    }
    return indices;
  }

  // Four-frame looping water; waves are periodic over 16px so tiles join seamlessly.
  const waterTexture = (variant, frame) =>
    cached(texCache, `w|${variant}|${frame}`, () => {
      const c = makeCanvas(16, 16);
      const g = c.getContext("2d");
      let indices;
      if (Number.isInteger(frame) && frame >= 0 && frame < 4) {
        waterPhases[frame] ??= buildWaterPhase(frame);
        indices = waterPhases[frame];
      } else {
        indices = buildWaterPhase(frame);
      }
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          px(g, waterRamp[indices[y * 16 + x]], x, y);
        }
      }
      for (let i = 0; i < 2; i++) {
        const x = Math.floor(hash(variant, i, frame + 3) * 14);
        const y = Math.floor(hash(variant, i, frame + 9) * 14);
        if (hash(variant, i, frame) > 0.45) px(g, waterRamp[5], x, y);
      }
      return c;
    });

  const tuftSprite = (color, lean) =>
    cached(texCache, `t|${color}|${lean}`, () => {
      const c = makeCanvas(13, 9);
      const g = c.getContext("2d");
      const r = [tone(color, -0.2), color, tone(color, 0.2), tone(color, 0.42)];
      for (const [bx, h] of tuftBlades) {
        for (let k = 0; k < h; k++) {
          const ci = k < 1 ? 0 : k < h - 2 ? 1 : k < h - 1 ? 2 : 3;
          px(g, r[ci], bx + Math.round(lean * (k / h) * 1.15), 8 - k);
        }
      }
      return c;
    });

  const flameFrame = (color, scale, frame) =>
    cached(texCache, `f|${color}|${scale}|${frame}`, () => {
      const W = Math.ceil(18 * scale);
      const H = Math.ceil(24 * scale);
      const ox = W >> 1;
      const oy = Math.ceil(17 * scale);
      const c = makeCanvas(W, H);
      const g = c.getContext("2d");
      const rim = tone(color, -0.3);
      const mid = tone(color, 0.3);
      const rows = Math.round((11 + flameHeights[frame]) * scale);
      for (let r = 0; r < rows; r++) {
        const t = r / rows;
        const half = Math.max(0.7, 3.5 * scale * (1 - t) ** 0.72);
        const x =
          ox + Math.round(Math.sin(frame * 1.0472 + t * 3.2) * t * 1.8 * scale);
        const y = oy + Math.round(4 * scale) - r - 1;
        const band = (col, lx, w) =>
          px(g, col, Math.round(lx), y, Math.max(1, Math.round(w)), 1);
        band(rim, x - half, half * 2);
        if (half > 1.6) band(color, x - half + 1, half * 2 - 2);
        if (t < 0.8 && half > 1.9) band(mid, x - half * 0.55, half * 1.1);
        if (t < 0.5 && half > 2.2)
          band("#fff0b7", x - half * 0.28, half * 0.56);
      }
      return { c, ox, oy };
    });

  function flame(x, y, color, scale = 1) {
    const b = flameFrame(color, scale, ((getTick() * 11 + x * 0.31) | 0) % 6);
    const fx = Math.round(x - 5 * scale);
    const fy = Math.round(y + 4 * scale);
    px(ctx, "#221a23", fx, fy, 10 * scale, 2 * scale);
    ctx.drawImage(b.c, Math.round(x - b.ox), Math.round(y - b.oy));
  }

  const shared = { texCache, cached, makeCanvas, px };
  const field = createTerrainField({
    ...shared,
    containsTile,
    terrainTile,
    biomeAt,
    iceFishingSpotAt,
  });
  const trees = createTreeSprites({
    ...shared,
    ctx,
    plainPixelArt,
    windAt,
    getFoliage: field.getFoliage,
    treeSheet,
  });

  return {
    drawShores,
    wheatStages,
    fenceTexture,
    structureArt,
    groundTexture,
    waterTexture,
    tuftSprite,
    flameFrame,
    flame,
    ...trees,
    ...field,
  };
}
