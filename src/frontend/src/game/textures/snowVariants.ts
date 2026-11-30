import { TERRAIN_TILE_SIZE as SIZE } from "./terrainTileArt";

export const SNOW_VARIANT_COUNT = 4;
const BORDER = 2;
const INNER = SIZE - 2 * BORDER;
const OFFSETS = [
  [0, 0],
  [5, 3],
  [2, 7],
] as const;

/** Stateless visual hash: never advances the run's gameplay RNG. */
export function snowVariantAt(x: number, y: number, seed = 0): number {
  let hash = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed;
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return ((hash ^ (hash >>> 16)) >>> 0) % SNOW_VARIANT_COUNT;
}

/** Rearranges interior marks only; all variants retain the source's two-pixel border. */
export function makeSnowVariants(base: Uint8ClampedArray): Uint8ClampedArray[] {
  return Array.from({ length: SNOW_VARIANT_COUNT }, (_, variant) => {
    const pixels = base.slice();
    if (variant === 0) return pixels;
    const [dx, dy] = OFFSETS[variant] ?? [0, 0];
    for (let y = BORDER; y < SIZE - BORDER; y++) {
      for (let x = BORDER; x < SIZE - BORDER; x++) {
        const sx = BORDER + ((x - BORDER + dx) % INNER);
        const sy = BORDER + ((y - BORDER + dy) % INNER);
        // A quiet tile keeps large fields from becoming a uniform carpet of marks.
        const source = variant === 3 ? 0 : (sy * SIZE + sx) * 4;
        pixels.set(base.subarray(source, source + 4), (y * SIZE + x) * 4);
      }
    }
    return pixels;
  });
}
