import type { Material } from "./PaletteSystem";
import type { Surface } from "./PixelDrawPrimitives";
import { line, oval } from "./SpritePaint";

type WeatherPainter = (s: Surface, frame: number) => void;

function mist(s: Surface, palette: Material, frame: number) {
  for (let i = 0; i < 8; i++) {
    const x = 9 + ((i * 7 + frame) % 16);
    const y = 9 + ((i * 3) % 16);
    const span = 4 + ((i * 3) % 8);
    for (let dx = -span; dx <= span; dx++) {
      s.dot(x + dx, y, palette, 4, 29 + 5 * (span - Math.abs(dx)));
      s.dot(x + dx - 1, y + 1, palette, 3, 20);
    }
  }
}

function kitsune(s: Surface, frame: number) {
  for (let i = 0; i < 8; i++) {
    const x = 4 + ((i * 9 + frame) % 24);
    const y = 5 + ((i * 7 + frame) % 23);
    line(s, x, y, -1, 3, "fire", 4);
    s.dot(x - 1, y + 3, "fire", 5);
    if (i % 2 === 0) s.dot(x + 2, y + 1, "jade", 4);
  }
}

function vadavagni(s: Surface, frame: number) {
  mist(s, "petal", frame);
  for (let i = 0; i < 5; i++) {
    const x = 6 + 5 * i;
    const y = 17 + ((i * 3 + frame) % 10);
    s.dot(x, y, "fire", 4, 168);
    s.dot(x - 1, y - 2, "fire", 5, 105);
  }
}

function indra(s: Surface, frame: number) {
  for (let i = 0; i < 11; i++) {
    const x = 5 + ((i * 11 + frame) % 23);
    const y = 3 + ((i * 5 + 2 * frame) % 22);
    line(s, x, y, -2, 5, "ice", i % 2 ? 4 : 3);
    s.dot(x - 2, y + 6, "violet", 4);
  }
}

function snow(s: Surface, frame: number) {
  for (let i = 0; i < 7; i++) {
    const x = 4 + ((i * 13 + frame) % 24);
    const y = 5 + ((i * 7 + frame) % 21);
    s.dot(x, y, "ice", 5);
    if (i % 3 !== 1) continue;
    line(s, x - 2, y, 4, 0, "fire", 5);
    line(s, x, y - 2, 0, 4, "ice", 5);
    s.dot(x, y, "ice", 4);
  }
}

function hyakki(s: Surface, frame: number) {
  mist(s, "violet", frame);
  for (let i = 0; i < 3; i++) {
    const x = 7 + i * 8;
    const y = 14 + ((i * 5 + frame) % 9);
    oval(s, x, y, 2, 3, "petal", 4, 150);
    s.dot(x, y - 1, "ice", 5);
    s.dot(x, y + 1, "ice", 4);
  }
}

export const mythWeather: Readonly<Record<string, WeatherPainter>> = {
  kitsune_sunshower: kitsune,
  vadavagni_mist: vadavagni,
  indra_downpour: indra,
  auspicious_snow: snow,
  hyakki_mist: hyakki,
};
