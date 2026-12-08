/** Item, recipe, registry, and indexed game data types split from dataTypes.ts. */

import type tiles from "@/data/tiles.json";
import type { AiBlueprints } from "./ai/aiSchema";
import type {
  BalanceData,
  CatalogDefinitions,
  DropDef,
  EncounterRewardDef,
  EnemyDef,
  HeroDef,
  LoreData,
  RegionsFile,
} from "./dataTypes";

import type { itemAndRecipeSchemas } from "./schema/itemsAndRecipes";
import type { survivalSchemas } from "./schema/survival";
import type { InferCheck } from "./schemaChecks";

export type ItemDef = InferCheck<
  typeof itemAndRecipeSchemas.items
>["items"][number];
export type ItemEffect = ItemDef["effects"][number];
export type RecipeDef = InferCheck<
  typeof itemAndRecipeSchemas.recipes
>["recipes"][number];

export type TileId = keyof typeof tiles;
interface TileDef {
  readonly id: TileId;
  readonly code: number;
}

export type CampfireEventDef = InferCheck<
  typeof survivalSchemas.campfireEvents
>["nodes"][number];

export type LootTableDef =
  | {
      readonly id: string;
      readonly kind: "independent";
      readonly entries: readonly Readonly<DropDef>[];
    }
  | {
      readonly id: string;
      readonly kind: "weighted";
      readonly entries: readonly {
        readonly itemId: string;
        readonly weight: number;
        readonly note?: boolean;
      }[];
    };

/** Indexed, read-only game data built once from the JSON files. */
export interface GameData {
  difficultyContracts: ReadonlyMap<
    string,
    import("../systems/combat/difficultyContracts").DifficultyContract
  >;
  emberBoons: ReadonlyMap<
    string,
    import("../systems/combat/emberBoons").EmberBoon
  >;
  balance: BalanceData;
  items: ReadonlyMap<string, ItemDef>;
  itemList: readonly ItemDef[];
  recipes: ReadonlyMap<string, RecipeDef>;
  recipeList: readonly RecipeDef[];
  tiles: ReadonlyMap<TileId, TileDef>;
  lootTables: ReadonlyMap<string, LootTableDef>;
  events: ReadonlyMap<string, CampfireEventDef>;
  enemies: ReadonlyMap<string, EnemyDef>;
  enemyAiBlueprints: AiBlueprints;
  encounters: ReadonlyMap<string, EncounterRewardDef>;
  regions: ReadonlyMap<string, RegionsFile["regions"][number]>;
  regionList: readonly RegionsFile["regions"][number][];
  heroes: ReadonlyMap<string, HeroDef>;
  defaultHeroId: string;
  lore: LoreData;
  worldObjects: RegionsFile["worldObjects"];
  dawnRenewal: RegionsFile["dawnRenewal"];
  catalog: CatalogDefinitions;
  tileSize: number;
  /** Relay socket ids declared by regions.json (total slots in the whole game). */
  relaySocketIds: readonly string[];
}
