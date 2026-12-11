import terrainData from "@/data/survivalTerrain.json";
import Phaser from "phaser";
import {
  MINERAL_LUT_HEIGHT,
  MINERAL_LUT_WIDTH,
  bakeMineralLut,
} from "./inkMineralPalette";

export const INK_PAPER_LUT_KEY = "__ink_paper_lut";
export const INK_MINERAL_LUT_KEY = "__ink_mineral_lut";
const LUT_SIZE = 64;

function samplePeriodic(
  x: number,
  y: number,
  scaleX: number,
  scaleY: number,
  seed: number,
): number {
  const periodX = Math.max(2, Math.round(LUT_SIZE / scaleX));
  const periodY = Math.max(2, Math.round(LUT_SIZE / scaleY));
  const fx = (x / LUT_SIZE) * periodX;
  const fy = (y / LUT_SIZE) * periodY;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const ux = tx * tx * (3 - 2 * tx);
  const uy = ty * ty * (3 - 2 * ty);
  const a = tileHash(x0, y0, periodX, periodY, seed);
  const b = tileHash(x0 + 1, y0, periodX, periodY, seed);
  const c = tileHash(x0, y0 + 1, periodX, periodY, seed);
  const d = tileHash(x0 + 1, y0 + 1, periodX, periodY, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function periodicNoise(
  x: number,
  y: number,
  scale: number,
  seed: number,
): number {
  return samplePeriodic(x, y, scale, scale, seed);
}

function periodicAnisoNoise(
  x: number,
  y: number,
  scaleX: number,
  scaleY: number,
  seed: number,
): number {
  return samplePeriodic(x, y, scaleX, scaleY, seed);
}

function tileHash(
  x: number,
  y: number,
  periodX: number,
  periodY: number,
  seed: number,
): number {
  const px = ((x % periodX) + periodX) % periodX;
  const py = ((y % periodY) + periodY) % periodY;
  let n =
    Math.imul(px, 374761393) +
    Math.imul(py, 668265263) +
    Math.imul(seed, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

/**
 * Bakes a 64x64 seamless 3-channel LUT texture once at startup:
 * R = low-freq rice-paper fiber, G = high-freq pigment granulation, B = CC0 16x16 blue noise.
 */
export function ensureInkPaperLut(scene: Phaser.Scene): void {
  const { textures } = scene;
  if (!textures.exists(INK_PAPER_LUT_KEY)) {
    const tex = textures.createCanvas(INK_PAPER_LUT_KEY, LUT_SIZE, LUT_SIZE);
    if (!tex) throw new Error("Unable to create the ink paper texture.");
    const ctx = tex.getContext();
    const img = ctx.createImageData(LUT_SIZE, LUT_SIZE);
    const blue = terrainData.blueNoise;
    for (let y = 0; y < LUT_SIZE; y++) {
      for (let x = 0; x < LUT_SIZE; x++) {
        const idx = (y * LUT_SIZE + x) * 4;
        const fiber =
          periodicAnisoNoise(x, y, 24, 6, 11) * 0.52 +
          periodicAnisoNoise(x, y, 6, 20, 29) * 0.28 +
          periodicNoise(x, y, 10, 47) * 0.2;
        const grain = periodicNoise(x, y, 4, 73);
        const bn = blue[y & 15][x & 15];
        img.data[idx] = Math.round(fiber * 255);
        img.data[idx + 1] = Math.round(grain * 255);
        img.data[idx + 2] = bn;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    tex.refresh();
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
  if (!textures.exists(INK_MINERAL_LUT_KEY)) {
    const tex = textures.createCanvas(
      INK_MINERAL_LUT_KEY,
      MINERAL_LUT_WIDTH,
      MINERAL_LUT_HEIGHT,
    );
    if (!tex)
      throw new Error("Unable to create the ink mineral palette texture.");
    const img = tex.context.createImageData(
      MINERAL_LUT_WIDTH,
      MINERAL_LUT_HEIGHT,
    );
    bakeMineralLut(img.data);
    tex.context.putImageData(img, 0, 0);
    tex.refresh();
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
}

// Interpolate the unwrapped world coordinate before repeating the paper tile.
export const INK_PAPER_VERTEX = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
attribute vec2 inPosition;
attribute vec2 inTexCoord;
uniform vec2 uCameraScroll;
uniform vec2 uCameraZoom;
uniform vec2 uResolution;
uniform vec4 uInkRaster;
varying vec2 outTexCoord;
varying vec2 outPaperCoord;
void main() {
  outTexCoord = inTexCoord * uInkRaster.xy + uInkRaster.zw;
  vec2 screen = vec2(outTexCoord.x, 1.0 - outTexCoord.y) * uResolution;
  outPaperCoord = (uCameraScroll + screen / uCameraZoom) / 64.0;
  gl_Position = vec4(inPosition, 0.0, 1.0);
}
`;
