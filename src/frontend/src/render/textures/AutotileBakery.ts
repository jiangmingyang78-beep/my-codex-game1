import type { Material } from "./PaletteSystem";
import { Surface, noise } from "./PixelDrawPrimitives";
export const terrain = {
  grass: "grass",
  heath: "wood",
  bog: "ice",
  cedar: "grass",
  meadowFlowers: "grass",
  fungus: "metal",
  dirt: "stone",
  sand: "wood",
  shallow: "ice",
  deep: "ice",
  flow: "ice",
  snow: "ice",
  ice: "ice",
  rock: "stone",
  darkRock: "metal",
  ore: "metal",
  slab: "stone",
  board: "wood",
} as const satisfies Record<string, Material>;
export type Ground = keyof typeof terrain;
const isWater = (g: Ground) => g === "flow" || g === "deep" || g === "shallow";
const isPath = (g: Ground) => g === "slab" || g === "board";

export function autotile(
  g: Ground,
  mask: number,
  variant: number,
  frame: number,
) {
  const s = new Surface(32);
  const wave = (2 * Math.PI) / 32;
  const phase = (frame * Math.PI) / 2;
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const grain = noise(x, y, variant * 1597 + 51);
      const cluster = noise(x >> 2, y >> 2, variant);
      let m: Material = terrain[g];
      let l = 2 + Number(cluster > 0.65) + Number(grain > 0.976);
      if (g === "sand" || g === "snow") l = 4 + Number(grain > 0.83);
      if (g === "ice") l = 3 + Number((x + y) % 16 < 3) + Number(grain > 0.98);
      if (g === "bog") l = 1 + Number(cluster > 0.55) + Number(grain > 0.97);
      if (g === "cedar")
        l = 1 + Number(cluster > 0.5) + Number((x - y + 32) % 11 === 0);
      if (g === "heath") l = 2 + Number(cluster > 0.4) + Number(grain > 0.94);
      if (g === "meadowFlowers" && grain > 0.97) {
        m = "fire";
        l = 4;
      }
      if (g === "fungus" && grain > 0.92) {
        m = "grass";
        l = 4;
      }
      if (isWater(g)) {
        const ripple = Math.sin(
          x * wave + phase + 1.3 * Math.sin(y * wave * 2 + phase),
        );
        const cross = Math.cos(y * wave * (g === "flow" ? 3 : 2) + phase);
        l =
          (g === "deep" ? 0 : 1) +
          Number(ripple > 0.1) +
          Number(cross + ripple > 1.3) +
          Number(g === "shallow" && Math.abs(cross - ripple) < 0.14);
      }
      const edge = Math.min(
        mask & 1 ? y : 64,
        mask & 2 ? 31 - x : 64,
        mask & 4 ? 31 - y : 64,
        mask & 8 ? x : 64,
      );
      if (isWater(g) && grain > 0.986) l = Math.min(5, l + 1);
      const lip = 2 + Number(Math.sin((x + y) * wave * 2) > 0.2);
      if (isPath(g)) {
        const horizontal = y >= 7 && y <= 24;
        const vertical = x >= 7 && x <= 24;
        const path =
          (horizontal && vertical) ||
          (horizontal && (x < 16 ? mask & 8 : mask & 2)) ||
          (vertical && (y < 16 ? mask & 1 : mask & 4));
        if (!path) {
          m = "grass";
          l = 2 + Number(grain > 0.8);
        } else if (g === "board")
          l = y % 6 === 0 ? 0 : y % 6 === 1 ? 4 : 2 + Number(grain > 0.93);
        else
          l =
            y % 8 === 0 || (x + (y >> 3) * 5) % 12 === 0
              ? 1
              : 3 + Number(grain > 0.95);
      } else if (edge <= lip) {
        if (g === "sand") {
          m = "ice";
          l = edge === lip ? 5 : 2;
        } else if (g === "grass" || g === "snow" || g === "ice") {
          m = "stone";
          l = 2 + Number(grain > 0.8);
        } else if (g === "ore" || g === "darkRock") l = 0;
      }
      if (
        (g === "ore" || g === "darkRock") &&
        (x + Math.floor(y / 3) + variant * 7) % 23 === 0
      )
        l = g === "ore" && grain > 0.65 ? 4 : 0;
      s.dot(x, y, m, l);
    }
  return s.image;
}
