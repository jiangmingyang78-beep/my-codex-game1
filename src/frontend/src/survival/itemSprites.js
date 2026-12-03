import survivalSprites from "../data/survivalSprites.json";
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
  peachwood_core: "wood",
  soma_dew: "water",
  rudraksha_bead: "resin",
  shimenawa: "rope",
  xirang_silt: "stone",
  firewash_fiber: "fiber",
  homa_ghee: "honey",
  kitsunebi_dust: "ember_dust",
  washi_paper: "fiber",
  yuki_marrow: "frost_crystal",
  ofuda: "fiber",
  peachwood_charm: "resin",
  firewash_cloak: "wool",
  yubu_sandals: "reed",
  rudraksha_mala: "berry",
  vajra_rod: "copperPick",
  agni_diya: "homa_ghee",
  kitsunebi_lantern: "frost_crystal",
  tengu_uchiwa: "reed",
  teru_teru_bozu: "wool",
  fusang_seedling: "birch_sapling",
  dushuo_seedling: "birch_sapling",
  parijata_seedling: "birch_sapling",
  ashvattha_seedling: "birch_sapling",
  kodama_seedling: "birch_sapling",
}))
  itemArt[id] = itemArt[art];

const itemIconSources = new Map();
export function itemIcon(id) {
  if (!itemIconSources.has(id)) {
    itemIconSources.set(id, itemArt[id].image.toDataURL());
  }
  return `<img class="item-icon" ${id === "hand" ? "" : `data-lookup-item="${id}"`} alt="" width="24" height="24" src="${itemIconSources.get(id)}">`;
}
