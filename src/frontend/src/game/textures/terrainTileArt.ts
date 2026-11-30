import type { DUAL_OVERLAYS } from "@/systems/world/dualGrid";
import { TILE } from "@/systems/world/worldTypes";
import {
  TERRAIN_NORMAL_PRESETS,
  normalSlope,
  writeNormal,
} from "./terrainNormalMath.mjs";

export const TERRAIN_TILE_SIZE = 16;

type Overlay = (typeof DUAL_OVERLAYS)[number];

/** Every terrain pixel comes from this table: shade/base/light form the noise ramp. */
export const TERRAIN_TILE_PALETTE = {
  snow: {
    shade: "#8497B2",
    base: "#A8B9D1",
    light: "#DCE7F5",
    detail: "#DCE7F5",
  },
  scorched: {
    shade: "#141824",
    base: "#1C1718",
    light: "#262C40",
    detail: "#141824",
    rim: "#141824",
    rimLight: "#4A4F5E",
  },
  water: {
    shade: "#1D3E5E",
    base: "#1D3E5E",
    light: "#3B7A9E",
    detail: "#3B7A9E",
    rim: "#1D3E5E",
    rimLight: "#3B7A9E",
  },
  ice: {
    shade: "#3B7A9E",
    base: "#5CA4C4",
    light: "#B8F2FF",
    detail: "#B8F2FF",
    rim: "#3B7A9E",
    rimLight: "#B8F2FF",
  },
} as const;

/** Rim direction that faces the light: top-left, in terrainRim's x-right, y-up axes. */
const LIGHT = { x: -1, y: 1 };

export const hexRgb = (hex: string) => {
  const value = Number.parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
};

/** Selective outline: edges facing the light (or the far bank of a sunken surface) catch it. */
export function terrainRimColor(
  surface: Overlay,
  rim: NonNullable<ReturnType<typeof terrainRim>>,
): number[] {
  const palette = TERRAIN_TILE_PALETTE[surface];
  const facing =
    Math.sign(TERRAIN_NORMAL_PRESETS[surface].bevel) *
    (rim.x * LIGHT.x + rim.y * LIGHT.y);
  return hexRgb(facing > 0 ? palette.rimLight : palette.rim);
}

export function isSnowBaseTile(tile: number): boolean {
  return tile === TILE.snow || tile === TILE.tree || tile === TILE.ice;
}

/** Matching corner pairs always produce exactly the same pixels along a shared side. */
export function isTerrainMaskPixel(
  mask: number,
  x: number,
  y: number,
): boolean {
  const u = x / (TERRAIN_TILE_SIZE - 1);
  const v = y / (TERRAIN_TILE_SIZE - 1);
  const top = (mask & 8 ? 1 - u : 0) + (mask & 4 ? u : 0);
  const bottom = (mask & 2 ? 1 - u : 0) + (mask & 1 ? u : 0);
  const density = top * (1 - v) + bottom * v;
  // Contract inward with a small stepped variation. The offset vanishes on shared sides.
  const inset =
    Math.sin(Math.PI * u) *
    Math.sin(Math.PI * v) *
    (0.04 + 0.045 * (1 + Math.sin(9 * u + 7 * v)));
  return density >= 0.5 + inset;
}

/** Shared sides have no outside neighbor in this mask, so they do not add false bevels. */
export function terrainRim(mask: Uint8Array, i: number) {
  const size = TERRAIN_TILE_SIZE;
  const x = i % size;
  const left = x > 0 && mask[i - 1] === 0;
  const right = x < size - 1 && mask[i + 1] === 0;
  const top = i >= size && mask[i - size] === 0;
  const bottom = i < size * (size - 1) && mask[i + size] === 0;
  return left || right || top || bottom
    ? { x: Number(right) - Number(left), y: Number(top) - Number(bottom) }
    : null;
}

export function bevelTerrainNormal(
  pixels: Uint8ClampedArray,
  offset: number,
  rim: NonNullable<ReturnType<typeof terrainRim>>,
  surface: keyof typeof TERRAIN_NORMAL_PRESETS,
): void {
  const { bevel } = TERRAIN_NORMAL_PRESETS[surface];
  const blue = pixels[offset + 2];
  writeNormal(
    pixels,
    offset,
    normalSlope(pixels[offset], blue) + rim.x * bevel,
    normalSlope(pixels[offset + 1], blue) + rim.y * bevel,
  );
}

export type EmberMark = "burning" | "scorched";
export type PaintRect = (
  color: number,
  x: number,
  y: number,
  width: number,
  height: number,
) => void;

/** Scorch sparks and active fire are painted separately from terrain diffuse colors. */
export function drawTerrainEmbers(
  surface: EmberMark,
  rect: PaintRect,
  x: number,
  y: number,
): void {
  rect(0xff5522, x - 3, y + 2, 1, 1);
  rect(0xff5522, x + 2, y - 1, 1, 1);
  if (surface === "burning") {
    rect(0xd95b26, x - 2, y - 1, 4, 3);
    rect(0xf59e3d, x - 1, y - 3, 2, 4);
    rect(0xfff0b3, x, y - 1, 1, 2);
  }
}
