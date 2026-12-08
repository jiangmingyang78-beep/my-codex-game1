import type Phaser from "phaser";
import { tileHash } from "../../../../game/textures/worldTexture";

const WIDTH = 512;
const HEIGHT = 128;
const TONES = ["#b1b6ad", "#777e7d", "#474d52"] as const;

function ridgeNoise(x: number, harmonic: number, salt: number): number {
  const t = (x * harmonic) / WIDTH;
  const i = Math.floor(t);
  const p = t - i;
  const a = tileHash(i % harmonic, 29, salt);
  const b = tileHash((i + 1) % harmonic, 29, salt);
  return a + (b - a) * p * p * (3 - 2 * p);
}

export function bakeInkRidge(
  scene: Phaser.Scene,
  key: string,
  layer: number,
  seed: number,
): void {
  const texture = scene.textures.createCanvas(key, WIDTH, HEIGHT);
  if (!texture) throw new Error("Could not create the ink horizon.");
  const ctx = texture.context;
  const salt = seed + 97 * layer;
  ctx.fillStyle = TONES[layer];
  for (let x = 0; x < WIDTH; x++) {
    const low = ridgeNoise(x, 4 + layer, salt);
    const middle = ridgeNoise(x, 7 + layer * 2, salt + 59);
    const fine = ridgeNoise(x, 19, salt + 113);
    const height = 12 + low * 38 + middle * 19 + fine * 8;
    const top = Math.floor(87 + layer * 12 - height);
    ctx.fillRect(x, top, 1, HEIGHT - top);
  }
  const fog = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  fog.addColorStop(0.1, "rgba(255,255,255,1)");
  fog.addColorStop(0.5, "rgba(255,255,255,0.86)");
  fog.addColorStop(0.82, "rgba(255,255,255,0.37)");
  fog.addColorStop(1, "rgba(255,255,255,0)");
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = fog;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.globalCompositeOperation = "source-over";
  texture.refresh();
}

export const CRANE_FRAMES = ["raised", "lowered"] as const;

const CRANES = [
  [
    " #      # ",
    "  #    #  ",
    "   #### # ",
    "    ##### ",
    "  ## ##   ",
    " ##       ",
  ],
  [
    "          ",
    "          ",
    "   #### # ",
    " ## ##### ",
    "#   ##    ",
    "     #    ",
  ],
] as const;

export function bakeInkCranes(scene: Phaser.Scene, key: string): void {
  const texture = scene.textures.createCanvas(key, 20, 6);
  if (!texture) throw new Error("Could not create the ink crane sprites.");
  const ctx = texture.context;
  ctx.fillStyle = "#25242a";
  for (let i = 0; i < CRANES.length; i++) {
    const glyph = CRANES[i];
    for (let y = 0; y < glyph.length; y++) {
      for (let x = 0; x < glyph[y].length; x++) {
        if (glyph[y][x] === "#") ctx.fillRect(i * 10 + x, y, 1, 1);
      }
    }
    texture.add(CRANE_FRAMES[i], 0, i * 10, 0, 10, 6);
  }
  texture.refresh();
}
