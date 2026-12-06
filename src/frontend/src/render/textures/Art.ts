import art from "../../data/survivalSprites.json";
import { Surface, noise, threshold } from "./PixelDrawPrimitives";
import { type Sprite, cached, finish, line, oval, stamp } from "./SpritePaint";

export type Overlay =
  | "wet"
  | "burning"
  | "scorched"
  | "frost"
  | "melt"
  | "coverage";
type Face = "up" | "down" | "left" | "right";
const playerCache = cached<Sprite>(256);
const facilityCache = cached<Sprite>(320);
export const frames = [
  "grass",
  "stone",
  "ice",
  "floor",
  "torch",
  "researchDesk",
  "brazier",
] as const;
export function paint(index: number) {
  const s = new Surface(32);
  if (index < 4) {
    const m = (["grass", "stone", "ice", "wood"] as const)[index];
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const grain = noise(x, y, 15 + index);
        const band = Math.sin(((x + (index === 2 ? 2 : 1) * y) * Math.PI) / 8);
        let level = 2 + Number(band * 0.3 + grain * 0.5 > threshold(x, y, 4));
        if (index === 3) level = y % 8 === 0 ? 0 : y % 8 === 1 ? 4 : level;
        s.dot(x, y, m, level);
        if (index === 0 && grain > 0.97) {
          s.dot(x - 1, y - 1, m, 4);
          s.dot(x, y - 2, m, 3);
        }
      }
  } else {
    s.shadow(16, 28, index === 4 ? 5 : 12);
    if (index === 5) {
      s.bevel(5, 16, 4, 11, "wood");
      s.bevel(24, 16, 4, 11, "wood");
      s.bevel(2, 10, 28, 9, "wood");
      s.bevel(8, 8, 14, 6, "stone");
      s.bevel(15, 8, 2, 6, "grass");
    } else {
      if (index === 4) s.bevel(13, 12, 6, 15, "wood");
      else {
        s.bevel(7, 18, 4, 9, "metal");
        s.bevel(22, 18, 4, 9, "metal");
        s.bevel(4, 14, 24, 7, "metal");
      }
      for (let y = 3; y < 16; y++) {
        const width = Math.min(y - 2, 16 - y, 5);
        const cx = 16 + Math.floor((15 - y) / 5);
        for (let dx = -width; dx <= width; dx++)
          s.dot(cx + dx, y, "fire", Math.abs(dx) === width ? 2 : y > 9 ? 5 : 4);
      }
    }
  }
  return s.image;
}

export function overlay(kind: Overlay, frame: number, mask = 15) {
  const s = new Surface(32);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const grain = noise(x, y, 13);
      const edge = Math.min(x, y, 31 - x, 31 - y);
      switch (kind) {
        case "wet":
          s.dot(
            x,
            y,
            "ice",
            grain > 0.94 && y % 5 === 0 ? 5 : 0,
            grain > 0.94 ? 85 : 55,
          );
          break;
        case "burning": {
          const dx = (x % 10) - 5;
          const base = 24 - (Math.floor(x / 10) % 2) * 5;
          const height =
            7 + Math.round(3 * Math.sin((frame * Math.PI) / 2 + x * 0.6));
          if (
            y <= base &&
            y >= base - height &&
            Math.abs(dx) < (y - base + height) * 0.52
          )
            s.dot(
              x,
              y,
              "fire",
              y > base - 3 ? 5 : Math.abs(dx) < 2 ? 4 : 2,
              225,
            );
          break;
        }
        case "scorched":
          if (Math.hypot(x - 16, y - 17) < 12 + grain * 4)
            s.dot(x, y, "metal", grain > 0.87 ? 1 : 0, 165);
          break;
        case "frost":
          if (edge < 5 && ((x + y) % 5 === 0 || edge < 2))
            s.dot(x, y, "ice", 5, 175);
          break;
        case "melt":
          s.dot(x, y, "ice", threshold(x, y, 4) < (frame + 1) / 5 ? 2 : 5, 95);
          break;
        case "coverage": {
          const border =
            (mask & 1 && y === 0) ||
            (mask & 2 && x === 31) ||
            (mask & 4 && y === 31) ||
            (mask & 8 && x === 0);
          if (border && (x + y) % 6 < 4) s.dot(x, y, "fire", 5, 220);
          else if (x % 4 === 0 && y % 4 === 0) s.dot(x, y, "fire", 4, 85);
          break;
        }
      }
    }
  return s.image;
}

export function playerSprite(
  face: Face,
  pose: "idle" | "walk" | "use",
  frame: number,
  armor: string,
  hit = false,
) {
  const f = frame % (pose === "walk" ? 4 : pose === "use" ? 3 : 2);
  const side = face === "left" ? -1 : 1;
  const lift = pose === "use" ? [1, -1, 0][f] : [0, 1, 0, -1][f];
  return playerCache([face, pose, f, armor, hit].join("/"), () => {
    const s = new Surface(32);
    s.shadow(16, 28, 9);
    const step = pose === "walk" ? [0, 2, 0, -2][f] : 0;
    s.bevel(10, 23 + step, 5, 4, "wood");
    s.bevel(18, 23 - step, 5, 4, "wood");
    const pattern =
      art.heroPatterns[
        face === "up" ? "back" : face === "down" ? "front" : "side"
      ];
    stamp(
      s,
      pattern,
      armor === "mail" ? "metal" : armor === "leather" ? "wood" : "grass",
      3,
      1 + lift,
      2,
      side < 0,
    );
    return finish(s, hit);
  });
}

export function facilitySprite(
  id: string,
  on: boolean,
  frame: number,
  progress = 0,
  port: "input" | "output" | "both" = "both",
) {
  const f = on ? frame & 3 : 0;
  const gems = Math.max(0, Math.min(4, Math.floor(progress)));
  return facilityCache([id, on, f, gems, port].join("/"), () => {
    const s = new Surface(32);
    s.shadow(16, 28, 12);
    const fire = (x: number, y: number) => {
      for (let i = -3; i <= 3; i++) {
        const h = on ? 6 - Math.abs(i) + ((i + f + 4) % 3) : 1;
        for (let j = 0; j < h; j++)
          s.dot(x + i, y - j, on ? "fire" : "metal", on ? (j < 2 ? 5 : 3) : 1);
      }
      if (on) s.dot(x + f - 2, y - 9 - f, "fire", 5);
    };
    if (/camp|brazier|torch/i.test(id)) {
      for (let i = 0; i < 9; i++)
        oval(
          s,
          16 + Math.round(10 * Math.cos(i * 0.7)),
          23 + Math.round(4 * Math.sin(i * 0.7)),
          3,
          2,
          "stone",
        );
      for (const d of [-1, 1]) line(s, 16 - d * 7, 24, d * 14, -6, "wood", 4);
      fire(16, 21);
    } else if (/pot|cook/i.test(id)) {
      fire(16, 25);
      for (const x of [5, 25]) s.bevel(x, 12, 2, 15, "wood");
      oval(s, 16, 18, 9, 6, "metal");
      oval(s, 16, 13 - (f % 2), 10, 2, "metal", 4);
      if (on) line(s, 16 + f, 10 - f, 2, -4, "ice", 4);
    } else if (/altar|totem|beacon/i.test(id)) {
      s.bevel(5, 24, 22, 4, "stone");
      s.bevel(9, 5, 14, 20, "stone");
      for (let i = 0; i < 4; i++)
        oval(
          s,
          13 + (i % 2) * 5,
          11 + (i >> 1) * 6,
          2,
          2,
          i < gems ? "fire" : "metal",
          i < gems ? 4 + Number(on && f === i) : 1,
        );
    } else if (/chest|box/i.test(id)) {
      s.bevel(4, 15, 24, 12, "wood");
      s.bevel(4, 12 - f * 2, 24, 5, "wood");
      for (const x of [7, 23]) s.bevel(x, 17, 2, 8, "metal");
      s.dot(22, 19, port === "output" ? "fire" : "ice", 5);
      if (port === "both") s.dot(24, 19, "fire", 5);
    } else {
      s.bevel(4, 12, 24, 15, "stone");
      s.bevel(20, 5, 6, 10, "metal");
      s.bevel(9, 17, 11, 9, "metal");
      if (/furnace|smelt/i.test(id)) fire(15, 23);
      else {
        oval(s, 15, 19, 6, 6, "metal");
        const dx = [4, 3, 0, -3][f];
        const dy = [0, 3, 4, 3][f];
        line(s, 15 - dx, 19 - dy, 2 * dx, 2 * dy, "wood", 5);
      }
      if (on) oval(s, 22 + f, 4 - f, 2, 1, "metal", 4, 140);
    }
    return finish(s);
  });
}
