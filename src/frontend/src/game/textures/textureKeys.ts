import { ENEMY_TEXTURE_DEFS } from "@/shared/monsterCatalog.js";
import type { SnowPineForm } from "./snowPine";
import { SPECIAL_ENEMY_TEXTURE_DEFS } from "./specialEnemyTextures";

export const ALL_ENEMY_TEXTURES = [
  ...ENEMY_TEXTURE_DEFS,
  ...SPECIAL_ENEMY_TEXTURE_DEFS,
];
const enemyTextureKeys = new Set(ALL_ENEMY_TEXTURES.map(({ key }) => key));

export const TEX = {
  world: "world-ground",
  hero: "hero",
  heroById: (id: string) => `hero:${id}`,
  door: "door",
  oilBarrel: "arena-oil-barrel",
  stonePillar: "arena-stone-pillar",
  slash: "slash",
  projectile: "projectile",
  shadow: "shadow",
  lootOrb: "loot_orb",
  lootByItem: (id: string) => `loot:${id}`,
  brazier: "brazier",
  campBase: "campfire_base",
  enemyFallback: "enemy_generic",
  tree: (variant: number) => `tree_${variant}`,
  snowPine: (form: SnowPineForm, variant: number) =>
    `snow_pine_${form}_${variant}`,
  node: (itemId: string) => `node_${itemId}`,
  enemy: (enemyId: string) => {
    const key = `enemy:${enemyId}`;
    if (enemyTextureKeys.has(key)) return key;
    return enemyId === "mill_spider" ? "spider" : "enemy_generic";
  },
} as const;
