import type { DualSurface } from "@/systems/world/dualGrid";
import {
  TERRAIN_TILE_SIZE as SIZE,
  TERRAIN_TILE_PALETTE,
  hexRgb,
} from "./terrainTileArt";

/**
 * light/shade: cluster count per tone · radius: cluster size in px · stretch: horizontal
 * elongation · dither: Bayer-dithered seam width (0 = hard edge) · speckle: lone light-pixel chance.
 */
export const TERRAIN_TILE_STYLE = {
  snow: {
    light: 0,
    shade: 1,
    radius: 1.2,
    stretch: 2.5,
    dither: 0.8,
    speckle: 0.02,
    seed: 11,
  },
  scorched: {
    light: 3,
    shade: 2,
    radius: 2.2,
    stretch: 1,
    dither: 0.6,
    speckle: 0.02,
    seed: 23,
  },
  water: {
    light: 2,
    shade: 0,
    radius: 1.2,
    stretch: 3,
    dither: 0.4,
    speckle: 0,
    seed: 37,
  },
  ice: {
    light: 2,
    shade: 2,
    radius: 1.5,
    stretch: 1,
    dither: 0.6,
    speckle: 0.01,
    seed: 41,
  },
} satisfies Record<DualSurface, Record<string, number>>;

const BAYER_4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Hand-placed one-pixel-high strokes: [x, y, width]. */
const DETAILS = {
  snow: [
    [4, 3, 3],
    [10, 7, 2],
    [3, 12, 2],
    [11, 13, 3],
  ],
  scorched: [
    [3, 4, 3],
    [5, 5, 2],
    [6, 6, 2],
    [11, 6, 2],
    [10, 7, 2],
    [6, 11, 2],
    [5, 12, 2],
    [7, 13, 3],
  ],
  water: [
    [3, 4, 5],
    [9, 7, 5],
    [5, 10, 6],
    [2, 13, 3],
  ],
  ice: [
    [3, 3, 2],
    [4, 4, 2],
    [5, 5, 2],
    [6, 6, 2],
    [10, 9, 2],
    [11, 10, 2],
    [12, 11, 2],
  ],
} satisfies Record<DualSurface, number[][]>;

function hash(x: number, y: number, seed: number): number {
  let v =
    Math.imul(x + 101, 374761393) ^
    Math.imul(y + 57, 668265263) ^
    Math.imul(seed + 13, 1274126177);
  v = Math.imul(v ^ (v >>> 13), 1274126177);
  return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
}

const wrap = (d: number) => {
  const a = Math.abs(d) % SIZE;
  return Math.min(a, SIZE - a);
};

/** Worley-style field measured with wrapped distance, so clusters cross tile edges seamlessly. */
function clusterField(
  x: number,
  y: number,
  count: number,
  style: (typeof TERRAIN_TILE_STYLE)[DualSurface],
  seed: number,
): number {
  let nearest = Number.POSITIVE_INFINITY;
  for (let k = 0; k < count; k++) {
    const dx = wrap(x + 0.5 - hash(k, 0, seed) * SIZE);
    const dy = wrap(y + 0.5 - hash(k, 1, seed) * SIZE);
    nearest = Math.min(nearest, Math.hypot(dx / style.stretch, dy));
  }
  return 1 - nearest / style.radius;
}

/** Opaque, seamlessly tiling RGBA: light and shade clusters, Bayer-dithered seams, authored strokes. */
export function paintTerrainBase(surface: DualSurface): Uint8ClampedArray {
  const palette = TERRAIN_TILE_PALETTE[surface];
  const style = TERRAIN_TILE_STYLE[surface];
  const ramp = [palette.shade, palette.base, palette.light].map(hexRgb);
  const pixels = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const x = i % SIZE;
    const y = Math.floor(i / SIZE);
    const jitter =
      ((BAYER_4[(y % 4) * 4 + (x % 4)] + 0.5) / 16 - 0.5) * style.dither;
    const on = (count: number, salt: number) =>
      clusterField(x, y, count, style, style.seed + salt) + jitter > 0;
    const glint = hash(x, y, style.seed + 7) < style.speckle;
    const tone = glint || on(style.light, 0) ? 2 : on(style.shade, 3) ? 0 : 1;
    pixels.set([...ramp[tone], 255], i * 4);
  }
  const detail = hexRgb(palette.detail);
  for (const [x, y, width] of DETAILS[surface]) {
    for (let dx = 0; dx < width; dx++)
      pixels.set(detail, (y * SIZE + x + dx) * 4);
  }
  return pixels;
}
