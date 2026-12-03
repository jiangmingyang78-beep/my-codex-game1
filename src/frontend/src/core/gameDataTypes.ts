import type {
  BalanceData,
  CatalogDefinitions,
  EncounterRewardDef,
  EnemyDef,
  HeroDef,
  LoreData,
  RegionsFile,
} from "./dataTypes";
import type { ItemDef, RecipeDef } from "./itemTypes";
import type {
  CampfireEventDef,
  LootTableDef,
  TileDef,
  TileId,
} from "./registryTypes";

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
