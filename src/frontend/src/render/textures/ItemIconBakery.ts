import enemies from "../../data/enemies.json";
import items from "../../data/items.json";
import plants from "../../data/plants.json";
import catalog from "../../data/survivalCatalog.json";
import art from "../../data/survivalSprites.json";
import type { Material } from "./PaletteSystem";
import { Surface } from "./PixelDrawPrimitives";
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
