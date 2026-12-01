import survivalSprites from "../data/survivalSprites.json";
import { createSurvivalAnimalArt } from "../game/textures/survivalAnimalArt.ts";
import { ENEMY_TEXTURE_DEFS } from "../shared/monsterCatalog.js";
import { pixelArt } from "./colorAndPixelArt.js";

export const { ink, deep, shade, slate, silver, ivory } =
  survivalSprites.palette;
export const { heroCloth, shrineRunes, animalFeedTime } = survivalSprites;
const { sealRune } = survivalSprites;

export const heroArt = Object.fromEntries(
  Object.entries(heroCloth).map(([material, cloth]) => [
    material,
    Object.fromEntries(
      Object.entries(survivalSprites.heroPatterns).map(([face, pattern]) => [
        face,
        pixelArt(
          pattern,
          {
            o: ink,
            k: "#2d5c62",
            h: "#b5dec2",
            m: "#76b49e",
            ...cloth,
            n: "#ecb477",
            f: "#d99b76",
            s: "#f5cda1",
            e: "#354050",
            g: "#c38c58",
          },
          6,
          15,
        ),
      ]),
    ),
  ]),
);

const hitPalette = {
  o: ink,
  H: "#fff4d3",
  M: "#ffe4b6",
  D: "#b69285",
  O: "#634e60",
  E: "#fff9e3",
  d: "#b69285",
};

export const enemyArt = Object.fromEntries(
  Object.entries(survivalSprites.enemyPatterns).map(([id, pattern]) => {
    const [H, M, D, O, E] = survivalSprites.enemyColors[id];
    const rows = pattern.trim().split(/\s+/);
    const anchor = Math.floor(rows[0].length / 2);
    const bottom = rows.length - (id.startsWith("bat") ? 0 : 2);
    return [
      id,
      {
        normal: pixelArt(
          pattern,
          { o: ink, H, M, D, O, E, d: D },
          anchor,
          bottom,
        ),
        hit: pixelArt(pattern, hitPalette, anchor, bottom),
      },
    ];
  }),
);

for (const def of ENEMY_TEXTURE_DEFS) {
  const enemyId = def.key.slice("enemy:".length);
  const seedHit = Object.fromEntries(
    Object.keys(def.palette).map((key) => [
      key,
      key === "o" ? "#ffe4b6" : "#fff4d3",
    ]),
  );
  enemyArt[enemyId] = {
    normal: pixelArt(
      def.pattern,
      def.palette,
      def.anchorX,
      def.anchorY,
      def.size,
      def.refine,
    ),
    hit: pixelArt(
      def.pattern,
      seedHit,
      def.anchorX + 1,
      def.anchorY + 1,
      def.size + 2,
      false,
    ),
  };
}

export const animalArt = createSurvivalAnimalArt(pixelArt);
export const pedestalArt = pixelArt(
  survivalSprites.pedestalPattern,
  { o: ink, d: deep, s: shade, l: slate, h: silver },
  7,
  10,
);
export const shrineRune = (pattern, color) =>
  pixelArt(pattern, { r: color }, 2, 2, 0, false);
export const createSealRunes = (altars) =>
  altars.map(({ color }) => shrineRune(sealRune, color));
export const dullSealRune = shrineRune(sealRune, "#9599a0");
