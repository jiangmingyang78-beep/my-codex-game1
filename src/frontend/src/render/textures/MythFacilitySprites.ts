import type { Material } from "./PaletteSystem";
import type { Surface } from "./PixelDrawPrimitives";
import { line, oval } from "./SpritePaint";

type Painter = (s: Surface, active: boolean, frame: number) => void;

function ember(s: Surface, x: number, y: number, frame: number) {
  const tip = [0, -1, 0, 1][frame];
  oval(s, x, y, 3, 3, "fire", 4);
  line(s, x - 1, y + 1, tip, -5, "fire", 5);
  s.dot(x + 3, y - 4 - (frame % 2), "fire", 3);
  s.dot(x - 3 + tip, y - 6, "fire", 4);
}

function snowShelter(s: Surface, active: boolean, frame: number) {
  oval(s, 12, 15, 10, 8, "ice", 4);
  s.bevel(3, 17, 18, 5, "ice");
  for (let i = 0; i < 4; i++) {
    line(s, 5 + i * 4, 13, 2, -2, "ice", 3);
    s.dot(5 + i * 4, 18, "ice", 3);
  }
  oval(s, 13, 18, 5, 5, "metal", 1);
  line(s, 9, 21, 8, 0, "violet", 0);
  if (active) {
    s.bevel(10, 19, 6, 2, "wood");
    ember(s, 13, 18, frame);
  }
}

function fireVat(s: Surface, active: boolean, frame: number) {
  s.bevel(4, 12, 16, 10, "metal");
  line(s, 6, 15, 0, 5, "jade", 2);
  line(s, 17, 16, 0, 4, "jade", 1);
  oval(s, 12, 11, 10, 5, "metal", 4);
  oval(s, 12, 11, 7, 3, active ? "ice" : "violet", active ? 3 : 1);
  if (active) line(s, 8 + frame, 10, 4, 0, "jade", 5);
}

function agniAltar(s: Surface, active: boolean, frame: number) {
  s.bevel(2, 17, 20, 5, "fire");
  s.bevel(4, 14, 16, 5, "stone");
  s.bevel(6, 11, 12, 5, "fire");
  line(s, 6, 11, 11, 0, "fire", 4);
  line(s, 8, 12, 7, 0, "petal", 0);
  for (const x of [6, 12, 18]) s.dot(x, 20, "wood", 4);
  if (active) {
    ember(s, 12, 10, frame);
    s.dot(9 + (frame % 2), 4 - (frame % 2), "fire", 5);
  }
}

function stepwell(s: Surface, active: boolean, frame: number) {
  s.bevel(2, 6, 20, 16, "stone");
  s.bevel(4, 8, 16, 12, "metal");
  s.bevel(6, 10, 12, 9, "jade");
  s.bevel(8, 13, 8, 5, "ice");
  line(s, 9 + (frame % 2), 14, 4, 0, "jade", 5);
  s.dot(14, 16, "ice", active ? 5 : 3);
}

function torii(s: Surface, active: boolean, frame: number) {
  const lacquer: Material = "fire";
  s.bevel(4, 6, 3, 16, lacquer);
  s.bevel(17, 6, 3, 16, lacquer);
  s.bevel(2, 5, 20, 3, lacquer);
  line(s, 2, 4, 19, 0, "violet", 0);
  s.dot(2, 3, "violet", 1);
  s.dot(21, 3, "violet", 1);
  s.bevel(3, 10, 18, 2, lacquer);
  line(s, 6, 13, 5, 1, "wood", 4);
  line(s, 12, 14, 5, -1, "wood", 4);
  for (const x of [9, 12, 15]) {
    const tip = x + [0, -1, 0, 1][frame];
    line(s, x, 14, tip - x, 2, "ice", active ? 5 : 4);
    s.dot(tip + 1, 17, "ice", active ? 5 : 3);
  }
  s.bevel(4, 20, 3, 2, "violet");
  s.bevel(17, 20, 3, 2, "violet");
}

export const mythFacilities: Readonly<Record<string, Painter>> = {
  kamakura_dome: snowShelter,
  taiping_vat: fireVat,
  agni_altar: agniAltar,
  baoli_stepwell: stepwell,
  torii_ward: torii,
};
