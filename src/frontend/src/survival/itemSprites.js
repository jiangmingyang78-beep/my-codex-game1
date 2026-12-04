import survivalSprites from "../data/survivalSprites.json";
import {
  mythItemFrame,
  mythItemIds,
} from "../render/textures/mythSpriteBakery";
import { ink, ivory, silver, slate } from "./characterSprites.js";
import { pixelArt } from "./colorAndPixelArt.js";

const { itemPatterns, itemTints } = survivalSprites;
const itemPalette = {
  o: ink,
  ...survivalSprites.itemPaletteBase,
  l: silver,
  h: ivory,
  s: slate,
};

export const itemArt = Object.fromEntries(
  Object.entries(itemPatterns).map(([id, pattern]) => [
    id,
    pixelArt(
      pattern,
      { ...itemPalette, ...itemTints[id] },
      0,
      0,
      id === "heal" ? 0 : 12,
    ),
  ]),
);

for (const [id, pattern, palette] of survivalSprites.specialItems) {
  const resolved = pattern === "fishIcon" ? survivalSprites.fishIcon : pattern;
  itemArt[id] = pixelArt(resolved, { o: ink, ...palette }, 0, 0, 12);
}

itemArt.hand = pixelArt(
  survivalSprites.handItem.pattern,
  { o: ink, ...survivalSprites.handItem.palette },
  0,
  0,
  12,
);

for (const [key, [shape, color]] of Object.entries(
  survivalSprites.ecologyItemArt,
)) {
  const accent = { l: color, h: color, g: color, x: color };
  itemArt[key] = pixelArt(
    itemPatterns[shape],
    { ...itemPalette, ...itemTints[shape], ...accent },
    0,
    0,
    12,
  );
}

for (const [id, art] of Object.entries({
  fusang_fruit: "berry",
  golden_twig: "wood",
  fusang_seedling: "birch_sapling",
  dushuo_seedling: "birch_sapling",
  parijata_seedling: "birch_sapling",
  ashvattha_seedling: "birch_sapling",
  kodama_seedling: "birch_sapling",
}))
  itemArt[id] = itemArt[art];
for (const id of mythItemIds) {
  Object.defineProperty(itemArt, id, {
    enumerable: true,
    get: () => mythItemFrame(id),
  });
}

const itemIconSources = new Map();
export function itemIcon(id) {
  if (!itemIconSources.has(id)) {
    itemIconSources.set(id, itemArt[id].image.toDataURL());
  }
  return `<img class="item-icon" ${id === "hand" ? "" : `data-lookup-item="${id}"`} alt="" width="24" height="24" src="${itemIconSources.get(id)}">`;
}
