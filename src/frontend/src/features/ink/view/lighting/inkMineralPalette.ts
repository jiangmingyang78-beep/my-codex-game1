export const MINERAL_PALETTE = {
  natural: -1,
  qinglu: 0,
  qianjiang: 1,
  yunyan: 2,
  songyan: 3,
  jinbi: 4,
} as const;

export const MINERAL_LUT_WIDTH = 256;

const positions = [0, 0.13, 0.3, 0.47, 0.65, 0.82, 1] as const;

// Display sRGB ramps calibrated in ascending tone from mineral shadow to silk highlight.
const pigments = [
  [0x102329, 0x1b3943, 0x245363, 0x337072, 0x55958a, 0x8fb8a1, 0xe3e7cb],
  [0x261f1e, 0x443531, 0x61483d, 0x815c48, 0xa78165, 0xcfb294, 0xf5e7cb],
  [0x181c24, 0x333a43, 0x515a65, 0x737d86, 0xa1a9af, 0xc9d0d1, 0xedf2f2],
  [0x0d0d10, 0x242528, 0x424345, 0x676769, 0x9d9d9b, 0xcfcfc9, 0xf8f7ef],
  [0x251213, 0x511d1b, 0x862f25, 0xb24a33, 0xd48c47, 0xf0be67, 0xfff4c5],
] as const;

export const MINERAL_LUT_HEIGHT = pigments.length;

const stagePalette = [
  MINERAL_PALETTE.natural,
  MINERAL_PALETTE.qinglu,
  MINERAL_PALETTE.qianjiang,
  MINERAL_PALETTE.yunyan,
  MINERAL_PALETTE.songyan,
] as const;

export function mineralPaletteFor(
  stage: 0 | 1 | 2 | 3 | 4,
  weather: string,
  gilded: boolean,
): number {
  if (gilded) return MINERAL_PALETTE.jinbi;
  if (
    stage > 0 &&
    stage < 4 &&
    (weather === "light_snow" ||
      weather === "blizzard" ||
      weather === "freezing_fog")
  )
    return MINERAL_PALETTE.yunyan;
  return stagePalette[stage];
}

/** One RGBA ramp per palette. All stop interpolation happens at texture creation. */
export function bakeMineralLut(rgba: Uint8ClampedArray): void {
  for (let row = 0; row < pigments.length; row++) {
    const ramp = pigments[row];
    let stop = 0;
    for (let x = 0; x < MINERAL_LUT_WIDTH; x++) {
      const tone = x / (MINERAL_LUT_WIDTH - 1);
      while (tone > positions[stop + 1]) stop++;
      const t =
        (tone - positions[stop]) / (positions[stop + 1] - positions[stop]);
      const k = t * t * (3 - 2 * t);
      const at = (row * MINERAL_LUT_WIDTH + x) * 4;
      for (let c = 0; c < 3; c++) {
        const shift = (2 - c) * 8;
        const a = (ramp[stop] >>> shift) & 255;
        const b = (ramp[stop + 1] >>> shift) & 255;
        rgba[at + c] = Math.round(a + (b - a) * k);
      }
      rgba[at + 3] = 255;
    }
  }
}
