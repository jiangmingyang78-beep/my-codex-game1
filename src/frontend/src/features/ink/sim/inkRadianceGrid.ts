import type { RunState, Systems } from "@/core/types";
import { solidAt } from "../../../systems/world/collision";
import {
  canHarvestInkRift,
  collectInkLights,
  getInkState,
  isInsideInkSeal,
  sampleInkPolarity,
} from "./inkPolarity";

export const INK_RADIANCE_GRID_SIZE = 128;
const INK_RADIANCE_TILE_SPAN = 64;
const HALF_SPAN = INK_RADIANCE_TILE_SPAN / 2;

export interface InkRadianceGridBounds {
  originX: number;
  originY: number;
  worldW: number;
  worldH: number;
  centerTx: number;
  centerTy: number;
  signature: string;
}

export function mapPolarityCell(
  b: number,
  a: number,
  r: number,
  inverted: boolean,
): { occluder: boolean; glyph: boolean } {
  const glyph = Math.abs(a - 128) < 40;
  const occluder = inverted ? a > 178 && r < 102 : b > 127;
  return { occluder, glyph };
}

export function computeRadianceGridSignature(
  state: RunState,
  sys: Systems,
  centerTx: number,
  centerTy: number,
): string {
  const ink = getInkState(state);
  const lights = collectInkLights(state, sys);
  let lightSum = 0;
  for (let i = 0; i < lights.length; i++) {
    const s = lights[i];
    lightSum =
      (lightSum +
        Math.round(s.x) * 3 +
        Math.round(s.y) * 7 +
        Math.round(s.radius)) |
      0;
  }
  const sealKey = ink.seal?.active ? `${ink.seal.tx},${ink.seal.ty}` : "n";
  const stampKey = ink.spellSeal
    ? `${ink.spellSeal.tx},${ink.spellSeal.ty}`
    : "n";
  const lightBucket = Math.round(state.hero.light / 6);
  return `${centerTx},${centerTy}:${ink.stage}:${ink.inverted ? 1 : 0}:${ink.scarMask.size}:${sealKey}:${stampKey}:${ink.sealBoostSec ? 1 : 0}:${lightBucket}:${lights.length}:${lightSum}`;
}

function stampTexel2x2(
  out: Uint8Array,
  gx: number,
  gy: number,
  r: number,
  g: number,
  b: number,
  a: number,
): void {
  for (let oy = 0; oy < 2; oy++) {
    const py = gy + oy;
    if (py < 0 || py >= INK_RADIANCE_GRID_SIZE) continue;
    for (let ox = 0; ox < 2; ox++) {
      const px = gx + ox;
      if (px < 0 || px >= INK_RADIANCE_GRID_SIZE) continue;
      const idx = (py * INK_RADIANCE_GRID_SIZE + px) * 4;
      out[idx] = r;
      out[idx + 1] = g;
      out[idx + 2] = b;
      out[idx + 3] = a;
    }
  }
}

export function packInkRadianceGrid(
  state: RunState,
  sys: Systems,
  outRgba: Uint8Array,
  bounds: InkRadianceGridBounds,
): void {
  const { world } = sys;
  const tileSize = world.tileSize;
  const centerTx = Math.floor(state.hero.x / tileSize);
  const centerTy = Math.floor(state.hero.y / tileSize);
  const startTx = centerTx - HALF_SPAN;
  const startTy = centerTy - HALF_SPAN;
  bounds.centerTx = centerTx;
  bounds.centerTy = centerTy;
  bounds.originX = startTx * tileSize;
  bounds.originY = startTy * tileSize;
  bounds.worldW = INK_RADIANCE_TILE_SPAN * tileSize;
  bounds.worldH = INK_RADIANCE_TILE_SPAN * tileSize;

  const ink = getInkState(state);
  const seal = ink.seal?.active ? ink.seal : null;
  const lights = collectInkLights(state, sys);
  const stageFour = ink.stage === 4;

  for (let dy = 0; dy < INK_RADIANCE_TILE_SPAN; dy++) {
    const ty = startTy + dy;
    const inY = ty >= 0 && ty < world.heightTiles;
    for (let dx = 0; dx < INK_RADIANCE_TILE_SPAN; dx++) {
      const tx = startTx + dx;
      const inBounds = inY && tx >= 0 && tx < world.widthTiles;
      const sample = sampleInkPolarity(state, sys, tx, ty, lights, false);
      const solid = inBounds
        ? solidAt(world, state.changesByObjectId, tx, ty)
        : true;
      const inSeal = isInsideInkSeal(state, tx, ty);
      const sealRim = seal
        ? Math.abs(Math.hypot(tx - seal.tx, ty - seal.ty) - seal.radiusTiles) <=
          0.65
        : false;
      const rift =
        stageFour &&
        inBounds &&
        !solid &&
        canHarvestInkRift(state, sys, tx, ty, lights);
      const cell = inBounds ? state.elements.at(tx, ty) : undefined;
      const b = sample.polarity === "INK_BLACK" || (solid && !inSeal) ? 255 : 0;
      const a =
        sealRim || rift ? 128 : sample.polarity === "PAPER_WHITE" ? 255 : 0;
      const r = sealRim || rift ? 255 : cell?.burning ? 230 : 0;
      const g = sealRim || rift ? 52 : cell?.burning ? 150 : 0;
      stampTexel2x2(outRgba, dx * 2, dy * 2, r, g, b, a);
    }
  }

  for (let i = 0; i < lights.length; i++) {
    const s = lights[i];
    const gx = Math.floor(
      ((s.x - bounds.originX) / bounds.worldW) * INK_RADIANCE_GRID_SIZE - 0.5,
    );
    const gy = Math.floor(
      ((s.y - bounds.originY) / bounds.worldH) * INK_RADIANCE_GRID_SIZE - 0.5,
    );
    const r = s.paper ? 245 : 255;
    const g = s.paper ? 232 : 196;
    stampTexel2x2(outRgba, gx, gy, r, g, 0, 255);
  }
  if (state.hero.light > 0) {
    const hx = Math.floor(
      ((state.hero.x - bounds.originX) / bounds.worldW) *
        INK_RADIANCE_GRID_SIZE -
        0.5,
    );
    const hy = Math.floor(
      ((state.hero.y - bounds.originY) / bounds.worldH) *
        INK_RADIANCE_GRID_SIZE -
        0.5,
    );
    stampTexel2x2(outRgba, hx, hy, 255, 204, 0, 255);
  }
}
