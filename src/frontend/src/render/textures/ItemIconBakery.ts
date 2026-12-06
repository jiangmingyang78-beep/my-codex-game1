import enemies from "../../data/enemies.json";
import items from "../../data/items.json";
import plants from "../../data/plants.json";
import catalog from "../../data/survivalCatalog.json";
import art from "../../data/survivalSprites.json";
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
import {
  type Sprite,
  cached,
  finish,
  hash,
  line,
  oval,
  stamp,
} from "./SpritePaint";
export const entries = new Map<string, { category: string; tags: string[] }>();
for (const [category, rows] of Object.entries(catalog))
  for (const [id, tag, key] of rows) {
    entries.set(id, { category, tags: [tag, key] });
    if (!entries.has(key)) entries.set(key, { category, tags: [tag, key] });
  }
for (const rows of [items.items, enemies.enemies, plants.plants])
  for (const row of rows) {
    const r = row as {
      id: string;
      type?: string;
      tags?: string[];
      faction?: string;
    };
    entries.set(r.id, {
      category: r.type ?? r.faction ?? "plant",
      tags: r.tags ?? [],
    });
  }
const patterns: Record<string, string> = {
  ...art.itemPatterns,
  hand: art.handItem.pattern,
};
for (const [id, p] of art.specialItems)
  patterns[String(id)] = p === "fishIcon" ? art.fishIcon : String(p);
for (const [id, [key]] of Object.entries(art.ecologyItemArt))
  patterns[id] = patterns[key];
const cache = cached<Sprite>(640);
export function itemSprite(id: string, phase = 0) {
  return cache(`${id}/${phase & 7}`, () => {
    const meta = entries.get(id);
    const label = [id, meta?.category, ...(meta?.tags ?? [])]
      .join(" ")
      .toLowerCase();
    const h = hash(label);
    const s = new Surface(24);
    const m: Material = /ice|cold|frost/.test(label)
      ? "ice"
      : /warm|fire|ember/.test(label)
        ? "fire"
        : /plant|leaf|herb/.test(label)
          ? "grass"
          : /wood|food|meal/.test(label)
            ? "wood"
            : (["metal", "stone", "grass", "wood"] as const)[h % 4];
    if (/compass/.test(label)) {
      oval(s, 12, 12, 10, 10, "metal");
      oval(s, 12, 12, 7, 7, "stone");
      const a = (phase * Math.PI) / 4;
      line(
        s,
        12,
        12,
        Math.round(7 * Math.sin(a)),
        -Math.round(7 * Math.cos(a)),
        "fire",
        5,
      );
    } else {
      const p = patterns[id] ?? patterns[meta?.tags[1] ?? ""];
      if (p) {
        const rows = p.trim().split(/\s+/);
        const w = Math.max(...rows.map((r) => r.length));
        const scale = Math.max(
          1,
          Math.min(2, Math.floor(24 / Math.max(w, rows.length))),
        );
        stamp(
          s,
          p,
          m,
          Math.floor((24 - w * scale) / 2),
          Math.floor((24 - rows.length * scale) / 2),
          scale,
        );
      } else if (/tool|weapon|axe|blade|pick/.test(label)) {
        line(s, 4, 21, 13, -15, "wood", 3);
        s.bevel(12, 3, 8, 6, m);
      } else if (/armor|equipment|boot/.test(label)) {
        s.bevel(6, 5, 13, 15, m);
        s.bevel(4, 5, 4, 6, m);
        s.bevel(17, 5, 4, 6, m);
      } else if (/food|meal|cook/.test(label)) {
        oval(s, 12, 14, 9, 5, "wood");
        oval(s, 12, 12, 8, 3, m, 4);
      } else {
        oval(s, 12, 13, 6 + (h % 4), 7 + ((h >>> 6) % 3), m);
        line(s, 8, 12, 4, -5, m, 5);
        for (let i = 0; i < 4; i++) s.dot(10 + i, 15 + ((h >> i) & 3), m, 4);
      }
    }
    return finish(s);
  });
}
