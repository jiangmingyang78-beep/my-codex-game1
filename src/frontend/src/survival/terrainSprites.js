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
import {
  groundCell,
  groundShades,
  waterCell,
  waterIndices,
} from "./terrainPatterns.js";
import { createTreeSprites } from "./treeSprites.js";

const { waterRamp, tuftBlades, flameHeights } = terrainData;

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

  // Quarry floors vary per tile; other floors take a macro-block cell so patches run across tile borders.
  const groundTexture = (land, detail, floor, variant, tx = 0, ty = 0) => {
    const quarryFloor = floor === 9 || floor === 3;
    const cell = quarryFloor ? variant : groundCell(tx, ty);
    return cached(texCache, `g|${land}|${detail}|${floor}|${cell}`, () => {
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
      const palette = [
        land,
        tone(land, 0.06),
        tone(land, 0.12),
        tone(land, -0.09),
        tone(land, -0.17),
      ];
      const dark = palette[3];
      const patchSeed = land.charCodeAt(2) * 31 + land.charCodeAt(4) * 7;
      const seed = cell * 977 + patchSeed;
      const shades = groundShades(cell, patchSeed);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) px(g, palette[shades[y * 16 + x]], x, y);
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
          px(g, dark, x + 1, y + 1, 2, 1);
        } else {
          px(g, dark, x, y + 1, 1, 1);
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
  };

  // Four-frame looping water over a 128px block, so the wave pattern does not repeat every tile.
  const waterTexture = (tx, ty, frame) => {
    const cell = waterCell(tx, ty);
    return cached(texCache, `w|${cell}|${frame}`, () => {
      const c = makeCanvas(16, 16);
      const g = c.getContext("2d");
      const indices = waterIndices(cell, frame);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          px(g, waterRamp[indices[y * 16 + x]], x, y);
        }
      }
      return c;
    });
  };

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
