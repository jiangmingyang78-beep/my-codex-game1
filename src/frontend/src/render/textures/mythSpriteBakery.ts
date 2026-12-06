import { mythIcons, paintMythIcon } from "./MythItemSprites";
import { mythTrees } from "./MythTreeSprites";
import type { Material } from "./PaletteSystem";
import { Surface } from "./PixelDrawPrimitives";
import { type Sprite, finish, line, oval } from "./SpritePaint";

const frameCount = 4;
type Painter = (s: Surface, active: boolean, frame: number) => void;
type WeatherPainter = (s: Surface, frame: number) => void;
type Size = (id: string) => number;

function ember(s: Surface, x: number, y: number, frame: number) {
  const tip = [0, -1, 0, 1][frame];
  oval(s, x, y, 3, 3, "fire", 4);
  line(s, x - 1, y + 1, tip, -5, "fire", 5);
  s.dot(x + 3, y - 4 - (frame % 2), "fire", 3);
  s.dot(x - 3 + tip, y - 6, "fire", 4);
}

const mythFacilities: Readonly<Record<string, Painter>> = {
  kamakura_dome(s, active, frame) {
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
  },
  taiping_vat(s, active, frame) {
    s.bevel(4, 12, 16, 10, "metal");
    line(s, 6, 15, 0, 5, "jade", 2);
    line(s, 17, 16, 0, 4, "jade", 1);
    oval(s, 12, 11, 10, 5, "metal", 4);
    oval(s, 12, 11, 7, 3, active ? "ice" : "violet", active ? 3 : 1);
    if (active) line(s, 8 + frame, 10, 4, 0, "jade", 5);
  },
  agni_altar(s, active, frame) {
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
  },
  baoli_stepwell(s, active, frame) {
    s.bevel(2, 6, 20, 16, "stone");
    s.bevel(4, 8, 16, 12, "metal");
    s.bevel(6, 10, 12, 9, "jade");
    s.bevel(8, 13, 8, 5, "ice");
    line(s, 9 + (frame % 2), 14, 4, 0, "jade", 5);
    s.dot(14, 16, "ice", active ? 5 : 3);
  },
  torii_ward(s, active, frame) {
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
  },
};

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

const mythWeather: Readonly<Record<string, WeatherPainter>> = {
  kitsune_sunshower(s, frame) {
    for (let i = 0; i < 8; i++) {
      const x = 4 + ((i * 9 + frame) % 24);
      const y = 5 + ((i * 7 + frame) % 23);
      line(s, x, y, -1, 3, "fire", 4);
      s.dot(x - 1, y + 3, "fire", 5);
      if (i % 2 === 0) s.dot(x + 2, y + 1, "jade", 4);
    }
  },
  vadavagni_mist(s, frame) {
    mist(s, "petal", frame);
    for (let i = 0; i < 5; i++) {
      const x = 6 + 5 * i;
      const y = 17 + ((i * 3 + frame) % 10);
      s.dot(x, y, "fire", 4, 168);
      s.dot(x - 1, y - 2, "fire", 5, 105);
    }
  },
  indra_downpour(s, frame) {
    for (let i = 0; i < 11; i++) {
      const x = 5 + ((i * 11 + frame) % 23);
      const y = 3 + ((i * 5 + 2 * frame) % 22);
      line(s, x, y, -2, 5, "ice", i % 2 ? 4 : 3);
      s.dot(x - 2, y + 6, "violet", 4);
    }
  },
  auspicious_snow(s, frame) {
    for (let i = 0; i < 7; i++) {
      const x = 4 + ((i * 13 + frame) % 24);
      const y = 5 + ((i * 7 + frame) % 21);
      s.dot(x, y, "ice", 5);
      if (i % 3 !== 1) continue;
      line(s, x - 2, y, 4, 0, "fire", 5);
      line(s, x, y - 2, 0, 4, "ice", 5);
      s.dot(x, y, "ice", 4);
    }
  },
  hyakki_mist(s, frame) {
    mist(s, "violet", frame);
    for (let i = 0; i < 3; i++) {
      const x = 7 + i * 8;
      const y = 14 + ((i * 5 + frame) % 9);
      oval(s, x, y, 2, 3, "petal", 4, 150);
      s.dot(x, y - 1, "ice", 5);
      s.dot(x, y + 1, "ice", 4);
    }
  },
};

function framesFor(
  painters: Readonly<Record<string, Painter>>,
  sizeFor: Size,
  anchorY: (size: number) => number,
  variants: number,
) {
  const baked = new Map<string, Sprite[]>();
  return (id: string, active: boolean, frame: number) => {
    if (!Object.hasOwn(painters, id)) return;
    let frames = baked.get(id);
    if (!frames) {
      const size = sizeFor(id);
      frames = [];
      for (let state = 0; state < variants; state++) {
        for (let i = 0; i < frameCount; i++) {
          const surface = new Surface(size);
          painters[id](surface, state === 1, i);
          const pair = finish(surface);
          pair.anchorX = size / 2;
          pair.anchorY = anchorY(size);
          frames.push(pair);
        }
      }
      baked.set(id, frames);
    }
    return frames[(active ? frameCount : 0) + (frame % frameCount)];
  };
}

export const mythTreeFrame = framesFor(
  mythTrees,
  (id) => (id === "ashvattha_banyan" ? 40 : 32),
  (size) => size - 6,
  2,
);

export const mythFacilityFrame = framesFor(
  mythFacilities,
  () => 24,
  () => 17,
  2,
);

const weatherPainters = Object.fromEntries(
  Object.entries(mythWeather).map(([id, paint]) => [
    id,
    (surface: Surface, _active: boolean, frame: number) =>
      paint(surface, frame),
  ]),
);
const weatherFrame = framesFor(
  weatherPainters,
  () => 32,
  () => 16,
  1,
);

export function mythWeatherFrame(id: string, frame: number) {
  return weatherFrame(id, false, frame);
}

const icons = new Map<string, Sprite>();
export function mythItemFrame(id: string) {
  if (!Object.hasOwn(mythIcons, id)) return;
  let icon = icons.get(id);
  if (!icon) {
    const surface = new Surface(16);
    paintMythIcon(surface, mythIcons[id]);
    icon = finish(surface);
    // Existing loose items are positioned from the top-left of a twelve-pixel icon.
    icon.anchorX = 2;
    icon.anchorY = 2;
    icons.set(id, icon);
  }
  return icon;
}

export const mythItemIds = Object.keys(mythIcons);
