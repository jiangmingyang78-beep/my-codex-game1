import quarryArt from "../data/survivalQuarryArt.json";
import terrainData from "../data/survivalTerrain.json";
import {
  createSurvivalFenceArt,
  createSurvivalWheatArt,
} from "../game/textures/survivalFarmArt.ts";
import { createSurvivalShoreArt } from "../game/textures/survivalShoreArt.ts";
import { createStructureArt } from "../game/textures/survivalStructureArt.ts";
import { associate } from "../render/lighting/NormalSurface";
import { normals } from "../render/textures/NormalMapBaker";
import { parseColor, pixelArt, shiftColor, toHex } from "./colorAndPixelArt.js";
import { hash } from "./config.js";
import { createTerrainField } from "./terrainField.js";
import {
  groundCell,
  groundShades,
  waterCell,
  waterIndices,
} from "./terrainPatterns.js";
import { createTreeSprites } from "./treeSprites.js";

const { tuftBlades, flameHeights } = terrainData;
const jade = ["#102f3a", "#124548", "#16605b", "#24796c", "#50a28a", "#cbefcb"];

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

// Opaque palette entries overwrite exactly. Preserve Canvas compositing for
// alpha, CSS colours and unlit tiles, including tiles lit later from cache.
function paintTile(palette, indices, lit, decorate) {
  const canvas = makeCanvas(16, 16);
  const g = canvas.getContext("2d");
  if (!lit || !palette.every((color) => /^#[0-9a-f]{6}$/i.test(color))) {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) px(g, palette[indices[y * 16 + x]], x, y);
    }
    decorate?.((index, x, y, w, h) => px(g, palette[index], x, y, w, h));
    return canvas;
  }

  // Both generators return a fresh index buffer. Apply stamps in draw order.
  decorate?.((index, x, y, w, h) => {
    for (let row = y; row < y + h; row++) {
      const start = row * 16 + x;
      indices.fill(index, start, start + w);
    }
  });
  const pixels = new ImageData(16, 16);
  const colors = palette.map(parseColor);
  for (let i = 0; i < indices.length; i++) {
    const color = colors[indices[i]];
    pixels.data[4 * i] = color[0];
    pixels.data[4 * i + 1] = color[1];
    pixels.data[4 * i + 2] = color[2];
    pixels.data[4 * i + 3] = 255;
  }
  g.putImageData(pixels, 0, 0);
  const normal = makeCanvas(16, 16);
  normal.getContext("2d").putImageData(normals(pixels, true), 0, 0);
  associate(canvas, normal);
  return canvas;
}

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
  const groundTexture = (
    land,
    detail,
    floor,
    variant,
    tx = 0,
    ty = 0,
    lit = false,
  ) => {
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
      // Keep cold ground and earth distinct from the moss under the canopy.
      const moss = floor !== 4 && parseColor(land)[1] > parseColor(land)[0];
      const [r, g, b] = parseColor(land);
      const base = moss ? toHex([r * 0.7, g, b + 6]) : land;
      const palette = [
        base,
        tone(base, moss ? 0.09 : 0.06),
        tone(base, moss ? 0.19 : 0.12),
        tone(base, moss ? -0.17 : -0.09),
        tone(base, moss ? -0.32 : -0.17),
        detail,
        tone(detail, 0.22),
      ];
      const dark = 3;
      const accent = 5;
      const bright = 6;
      const patchSeed = land.charCodeAt(2) * 31 + land.charCodeAt(4) * 7;
      const seed = cell * 977 + patchSeed;
      const shades = groundShades(cell, patchSeed);
      return paintTile(palette, shades, lit, (stamp) => {
        const xMax = floor === 4 ? 11 : 13;
        const yMin = floor === 4 ? 2 : 3;
        const yRange = floor === 4 ? 12 : 11;
        const clumps = moss ? Math.floor(hash(seed, 1, 8) * 3) : 3;
        for (let i = 0; i < clumps; i++) {
          const x = 1 + Math.floor(hash(seed, i, 5) * xMax);
          const y = yMin + Math.floor(hash(seed, i, 6) * yRange);
          if (floor === 4) {
            stamp(accent, x, y, 3, 1);
            stamp(bright, x, y, 1, 1);
            stamp(dark, x + 1, y + 1, 2, 1);
          } else {
            stamp(dark, x, y + 1, 1, 1);
            stamp(accent, x, y - 1, 1, 2);
            stamp(bright, x, y - 1, 1, 1);
            if (i === 0) {
              stamp(accent, x + 2, y, 1, 1);
              stamp(bright, x + 2, y - 1, 1, 1);
            }
          }
        }
      });
    });
  };

  // Four-frame looping water over a 128px block, so the wave pattern does not repeat every tile.
  const waterTexture = (tx, ty, frame, lit = false) => {
    const cell = waterCell(tx, ty);
    return cached(texCache, `w|${cell}|${frame}`, () =>
      paintTile(jade, waterIndices(cell, frame), lit),
    );
  };

  const tuftSprite = (color, lean, pressed = false, warm = false) =>
    cached(texCache, `t|${color}|${lean}|${+pressed}|${+warm}`, () => {
      const c = makeCanvas(13, 9);
      const g = c.getContext("2d");
      const r = [tone(color, -0.2), color, tone(color, 0.2), tone(color, 0.42)];
      if (warm) {
        r[2] = "#c89959";
        r[3] = "#ffdb88";
      }
      for (const [bx, height] of tuftBlades) {
        const h = pressed ? height - 2 : height;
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
