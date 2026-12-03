import type { Material } from "./PaletteSystem";
import { Surface } from "./PixelDrawPrimitives";
import { type Sprite, cached, finish, hash, line, oval } from "./SpritePaint";
const cache = cached<Sprite>(384);
export function propSprite(
  kind: "tree" | "bush" | "rock" | "crop" | "stump",
  id: string,
  stage: number,
  phase: number,
  hit = false,
) {
  const f = phase & 3;
  return cache([kind, id, stage, f, hit].join("/"), () => {
    const s = new Surface(32);
    const h = hash(id);
    const sway = [0, 1, 0, -1][f];
    s.shadow(16, 28, 9);
    if (kind === "tree" || kind === "stump" || kind === "bush") {
      s.bevel(
        12,
        kind === "stump" ? 21 : 15,
        8,
        kind === "stump" ? 7 : 13,
        "wood",
      );
      line(s, 15, 22, 0, 4, "wood", 4);
      if (kind === "stump") oval(s, 16, 21, 5, 2, "wood", 4);
      else {
        const y = kind === "tree" ? 13 : 21;
        oval(s, 15 + sway, y, 13, 8, "grass", 2);
        oval(s, 12 + sway, y - 4, 9, 6, "grass");
        oval(s, 17 + sway, y - 7, 7, 5, "grass", 4);
      }
    } else if (kind === "rock") {
      oval(s, 15, 20, 13, 9, "stone");
      oval(s, 11, 15, 7, 5, "stone");
      const m: Material = (["stone", "wood", "metal", "ice", "fire"] as const)[
        Math.max(0, Math.min(4, stage - 1))
      ];
      for (let i = 0; i < stage + 1; i++) {
        const x = 7 + ((i * 7 + (h % 3)) % 18);
        const y = 18 + ((i * 5) % 7);
        line(s, x, y, 3, -5, m, 4);
        s.dot(x + 3, y - 5, m, 5);
      }
    } else {
      oval(s, 16, 26, 6, 2, "stone", 1);
      if (!stage) s.dot(16, 25, "wood", 4);
      else {
        const top = 25 - stage * 5;
        line(s, 16, 25, 0, top - 25, "grass", 4);
        for (let i = 0; i < stage; i++) {
          oval(s, 13, 23 - i * 5, 4, 2, "grass");
          oval(s, 19, 21 - i * 5, 4, 2, "grass", 4);
        }
        if (stage >= 3)
          for (const dx of [-4, 0, 4])
            oval(
              s,
              16 + dx,
              top + Math.abs(dx),
              2,
              3,
              h % 2 ? "fire" : "wood",
              4,
            );
      }
    }
    const sprite = finish(s, hit);
    const emissive = new Uint8Array(1024);
    if (kind === "rock" && stage >= 4)
      for (let i = 0; i < stage + 1; i++)
        emissive[(13 + ((i * 5) % 7)) * 32 + 10 + ((i * 7 + (h % 3)) % 18)] =
          255;
    return Object.assign(sprite, { emissive });
  });
}
