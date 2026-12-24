import terrainData from "../data/survivalTerrain.json";
import { hash } from "./config.js";

const { blueNoise, waterPattern, waterThresholds, groundPattern, edgeFringe } =
  terrainData;
const TILE = 16;
const TAU = Math.PI * 2;

/** Blue-noise threshold in (0, 1), tiled every 16 pixels. */
export const blueAt = (x, y) => (blueNoise[y & 15][x & 15] + 0.5) / 256;

const wrap = (value, period) => ((value % period) + period) % period;

/** Index of a tile inside a square macro block that repeats every `periodTiles` tiles. */
const macroCell = (tx, ty, periodTiles) =>
  wrap(ty, periodTiles) * periodTiles + wrap(tx, periodTiles);

export const waterCell = (tx, ty) =>
  macroCell(tx, ty, waterPattern.periodTiles);
export const groundCell = (tx, ty) =>
  macroCell(tx, ty, groundPattern.periodTiles);

/**
 * Ramp indices (0-5) for one 16x16 water tile. Waves use whole wave numbers
 * over the macro block and whole cycles over the four frames, so the block
 * tiles in space and the animation loops.
 */
export function waterIndices(cell, frame) {
  const { periodTiles, waves, dither, glint } = waterPattern;
  const period = periodTiles * TILE;
  const ox = (cell % periodTiles) * TILE;
  const oy = Math.floor(cell / periodTiles) * TILE;
  const indices = new Uint8Array(TILE * TILE);
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const X = ox + x;
      const Y = oy + y;
      let wave = 0;
      for (const [kx, ky, amp, cycles, phase] of waves)
        wave +=
          amp *
          Math.sin(
            TAU * ((kx * X + ky * Y) / period + (cycles * frame) / 4) + phase,
          );
      const t = wave + (blueAt(x, y) - 0.5) * dither;
      let idx = 0;
      while (idx < 4 && t > waterThresholds[idx]) idx++;
      // Break bright crests into short horizontal threads on the macro grid.
      if (idx === 4 && t > waterThresholds[3] + glint) {
        const lane = (Y + Math.floor(X / 16) * 2 + frame) & 3;
        if (lane === 2) idx = 5;
      }
      indices[y * TILE + x] = idx;
    }
  }
  return indices;
}

// Periodic value noise: lattice values wrap every `cells` points across the block.
function latticeNoise(X, Y, cells, period, seed) {
  const size = period / cells;
  const gx = X / size;
  const gy = Y / size;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const sx = (gx - ix) ** 2 * (3 - 2 * (gx - ix));
  const sy = (gy - iy) ** 2 * (3 - 2 * (gy - iy));
  const at = (i, j) => hash(wrap(i, cells), wrap(j, cells), seed);
  const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * sx;
  const bottom = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * sx;
  return top + (bottom - top) * sy;
}

/**
 * Shade codes for one 16x16 ground tile: 0 base, 1/2 light bands, 3/4 dark
 * bands. Patches come from noise that is continuous across tile borders and
 * repeats once per macro block.
 */
export function groundShades(cell, seed) {
  const { periodTiles, octaves, bands, dither } = groundPattern;
  const period = periodTiles * TILE;
  const ox = (cell % periodTiles) * TILE;
  const oy = Math.floor(cell / periodTiles) * TILE;
  const shades = new Uint8Array(TILE * TILE);
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      let n = 0;
      for (const [cells, weight] of octaves)
        n +=
          weight *
          latticeNoise(ox + x + oy + y, oy + y, cells, period, seed + cells);
      const d = (blueAt(x, y) - 0.5) * dither * 0.5;
      shades[y * TILE + x] =
        n > bands[3]
          ? 2
          : n > bands[2] + d
            ? 1
            : n < bands[0]
              ? 4
              : n < bands[1] + d
                ? 3
                : 0;
    }
  }
  return shades;
}

/** Whether a fringe pixel `depth` pixels in from a tile side takes the neighbour's colour. */
export const fringeAt = (x, y, depth) =>
  blueAt(x, y) < (edgeFringe[depth] ?? 0);

export const FRINGE_DEPTH = edgeFringe.length;
