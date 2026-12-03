import ecology from "../../data/survivalEcologyArt.json";
import art from "../../data/survivalSprites.json";
import { Surface, noise } from "./PixelDrawPrimitives";
import { type Sprite, cached, finish, hash, oval, stamp } from "./SpritePaint";
const cache = cached<Sprite>(512);
const patterns: Record<string, string> = Object.assign(
  {},
  art.enemyPatterns,
  Object.fromEntries(
    Object.entries(ecology.creature).map(([id, v]) => [id, v.art]),
  ),
);
export function monsterSprite(
  id: string,
  tier: number,
  frame: number,
  hit = false,
  dead = false,
  flip = false,
) {
  const f = frame & 3;
  return cache([id, tier, f, hit, dead, flip].join("/"), () => {
    const boss = tier >= 5;
    const s = new Surface(boss ? 48 : 32);
    const cx = s.size / 2;
    const cy = cx + [0, 1, 0, -1][f];
    const h = hash(id);
    const shade = /shadow|shade|abyss/i.test(id);
    s.shadow(cx, s.size - 4, cx - 6);
    if (shade) {
      for (let i = 0; i < 7; i++)
        oval(
          s,
          cx - 8 + i * 3,
          cy + Math.round(Math.sin(i + f) * 3),
          5,
          7,
          "metal",
          1,
          145,
        );
      s.dot(cx - 3, cy - 2, "fire", f % 2 ? 2 : 5);
      s.dot(cx + 3, cy - 2, "fire", f % 2 ? 2 : 5);
    } else if (id === "hen" || id === "sheep") {
      const dir = flip ? -1 : 1;
      oval(
        s,
        cx - 2,
        cy + 2,
        id === "hen" ? 7 : 10,
        id === "hen" ? 6 : 7,
        "stone",
        5,
      );
      oval(s, cx + dir * 7, cy - 2, 4, 4, id === "hen" ? "wood" : "metal", 3);
      s.dot(cx + dir * 8, cy - 3, "metal", 0);
      if (id === "hen") {
        s.bevel(cx + dir * 6, cy - 8, 4, 3, "fire");
        s.dot(cx + dir * 12, cy - 2, "fire", 4);
      }
      for (const dx of [-5, 4])
        s.bevel(cx + dx, cy + 7 + (f % 2), 2, 4, "wood");
    } else {
      const p =
        (/bat|crow/.test(id)
          ? patterns[f % 2 ? "batUp" : "batDown"]
          : patterns[id]) ?? patterns[["scout", "moss", "stone"][h % 3]];
      const rows = p.trim().split(/\s+/);
      const scale = Math.max(
        1,
        Math.min(
          2,
          Math.floor(
            (s.size - 2) / Math.max(rows.length, ...rows.map((r) => r.length)),
          ),
        ),
      );
      stamp(
        s,
        p,
        ["grass", "stone", "wood", "ice"][h % 4] as "grass",
        cx - Math.floor((Math.max(...rows.map((r) => r.length)) * scale) / 2),
        cy - Math.floor((rows.length * scale) / 2),
        scale,
        flip,
      );
      if (tier >= 3) {
        s.bevel(cx - 6, cy + 2, 13, 5, "metal");
        s.dot(cx - 3, cy, "fire", 5);
        s.dot(cx + 3, cy, "fire", 5);
      }
      if (tier >= 4)
        for (let i = 0; i < 14; i++) {
          const a = (i * Math.PI) / 7;
          s.dot(
            cx + Math.round(Math.cos(a) * (cx - 2)),
            cy + Math.round(Math.sin(a) * (cx - 4)),
            "ice",
            4,
            145,
          );
        }
    }
    if (dead) {
      for (let i = 0; i < s.size * s.size; i++)
        if (noise(i % s.size, Math.floor(i / s.size), h) < (f + 1) / 4)
          s.image.data[i * 4 + 3] = 0;
    }
    return finish(s, hit);
  });
}
