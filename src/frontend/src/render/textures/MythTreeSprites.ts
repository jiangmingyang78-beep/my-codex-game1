import type { Material } from "./PaletteSystem";
import { type Surface, noise } from "./PixelDrawPrimitives";
import { line, oval } from "./SpritePaint";

const breeze = [0, -1, 0, 1];
type TreePainter = (s: Surface, night: boolean, frame: number) => void;

function bough(
  s: Surface,
  x: number,
  y: number,
  dx: number,
  dy: number,
  material: Material = "wood",
) {
  line(s, x, y, dx, dy, material, 0);
  line(s, x - 1, y - 1, dx, dy, material, 2);
  line(s, x - 2, y - 1, dx, dy, material, 3);
}

function crown(
  s: Surface,
  x: number,
  y: number,
  rx: number,
  ry: number,
  material: Material,
  level: number,
) {
  oval(s, x, y, rx, ry, material, level);
  for (let dy = -ry + 1; dy < ry; dy++) {
    for (let dx = -rx + 1; dx < rx; dx++) {
      if ((dx / rx) ** 2 + (dy / ry) ** 2 > 0.78) continue;
      const n = noise(x + dx, y + dy, 47);
      if (n > 0.85) s.dot(x + dx, y + dy, material, Math.min(5, level + 1));
      else if (n < 0.11)
        s.dot(x + dx, y + dy, material, Math.max(1, level - 1));
    }
  }
}

function fusang(s: Surface, night: boolean, frame: number) {
  const wind = breeze[frame];
  bough(s, 17, 28, -3, -16, "fire");
  bough(s, 16, 21, 8 + wind, -7, "fire");
  bough(s, 15, 21, -8 + wind, -6, "fire");
  crown(s, 8 + wind, 14, 6, 4, "fire", night ? 2 : 3);
  crown(s, 23 + wind, 13, 7, 5, "fire", night ? 3 : 4);
  crown(s, 14 + wind, 9, 7, 6, "fire", night ? 3 : 4);
  for (let i = 0; i < 6; i++) {
    const x = 5 + ((i * 7) % 22) + wind;
    const y = 13 + ((i * 3) % 6);
    s.dot(x, y, "fire", 4);
    s.dot(x - 1, y - 1, "fire", 5);
  }
}

function peach(s: Surface, night: boolean, frame: number) {
  const wind = breeze[frame];
  oval(s, 15, 29, 7, 2, "petal", night ? 4 : 2, night ? 105 : 65);
  bough(s, 16, 28, 3, -8);
  bough(s, 19, 22, -7, -7);
  bough(s, 13, 17, -7, -4);
  bough(s, 17, 20, 6, -8);
  crown(s, 7 + wind, 12, 5, 4, "petal", night ? 2 : 4);
  crown(s, 14 + wind, 9, 7, 5, "petal", night ? 3 : 4);
  crown(s, 23 + wind, 13, 5, 4, "petal", night ? 2 : 3);
  s.dot(13 + wind, 21, "petal", 4);
}

function parijata(s: Surface, night: boolean, frame: number) {
  const wind = breeze[frame];
  bough(s, 16, 28, -1, -16);
  bough(s, 15, 21, -7, -6);
  bough(s, 15, 19, 7, -7);
  crown(s, 15 + wind, 10, 8, 6, "jade", night ? 1 : 3);
  crown(s, 7 + wind, 15, 5, 4, "jade", night ? 2 : 3);
  crown(s, 23 + wind, 14, 5, 4, "jade", night ? 2 : 3);
  for (let i = 0; i < 7; i++) {
    const x = 5 + ((i * 7) % 21) + wind;
    const y = 7 + ((i * 3) % 10);
    if (night) oval(s, x, y, 2, 2, "ice", 4);
    s.dot(x, y, night ? "ice" : "jade", night ? 5 : 4);
    if (night) s.dot(x, y + 1, "fire", 4);
  }
}

function banyan(s: Surface, night: boolean, frame: number) {
  const wind = breeze[frame];
  for (let i = 0; i < 6; i++) {
    const x = 9 + i * 4;
    line(s, x, 16, (i % 2) - 1, 15 + (i % 3), "wood", 1 + (i % 2));
    s.dot(x + 1, 22 + (i % 2), "wood", 3);
  }
  bough(s, 22, 36, -2, -19);
  bough(s, 20, 25, -9, -7);
  line(s, 20, 35, -11, 3, "wood", 2);
  line(s, 21, 35, 10, 2, "wood", 1);
  crown(s, 12 + wind, 15, 10, 6, "jade", night ? 2 : 3);
  crown(s, 29 + wind, 15, 9, 7, "grass", night ? 2 : 3);
  crown(s, 20 + wind, 10, 13, 7, "jade", night ? 3 : 4);
}

function cedar(s: Surface, night: boolean, frame: number, sacred: boolean) {
  const wind = breeze[frame];
  bough(s, 17, 29, -1, -21);
  for (let i = 0; i < 4; i++) {
    const top = 2 + i * 4;
    for (let dy = 0; dy < 6; dy++) {
      const half = Math.floor(dy * 0.72) + i;
      for (let dx = -half; dx <= half; dx++) {
        const shade = dy === 5 ? 1 : dx === -half ? 0 : dx < 0 ? 4 : 3;
        s.dot(
          16 + wind + dx,
          top + dy,
          sacred ? "jade" : "grass",
          night && shade > 1 ? shade - 1 : shade,
        );
      }
    }
  }
  if (sacred) {
    line(s, 11, 22, 10, 1, "wood", 4);
    for (const x of [13, 17, 20]) {
      line(s, x, 23, wind, 2, "ice", 5);
      s.dot(x + wind + 1, 26, "ice", 4);
    }
  } else if (night) {
    const x = 22 + wind;
    oval(s, x, 23, 3, 4, "ice", 4, 106);
    oval(s, x, 22, 2, 2, "ice", 5);
    s.dot(x - 1, 22, "violet", 0);
    s.dot(x + 1, 22, "violet", 0);
    s.dot(x, 23, "violet", 1);
    line(s, x, 24, 0, 2, "ice", 4);
  } else {
    line(s, 13, 27, 3, -1, "grass", 3);
    s.dot(19, 28, "jade", 4);
  }
}

export const mythTrees: Readonly<Record<string, TreePainter>> = {
  fusang_sapling: fusang,
  dushuo_peach: peach,
  parijata_tree: parijata,
  ashvattha_banyan: banyan,
  shinboku_cedar: (s, night, frame) => cedar(s, night, frame, true),
  kodama_cedar: (s, night, frame) => cedar(s, night, frame, false),
};
