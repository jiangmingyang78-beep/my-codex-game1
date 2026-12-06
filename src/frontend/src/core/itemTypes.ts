/** Item, recipe, registry, and indexed game data types split from dataTypes.ts. */

import type tiles from "@/data/tiles.json";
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

type OwnedStatName =
  | "maxHp"
  | "attackDamage"
  | "coldResist"
  | "damageReduction"
  | "moveSpeedBonus"
  | "dashCooldownReductionSec"
  | "immunityBonusSec";

export type ItemEffect =
  | {
      trigger: "use";
      type: "restore_stat";
      stat: "hunger" | "hp" | "light";
      amount: number;
      requiresBelowMax?: boolean;
    }
  | {
      trigger: "use" | "owned";
      type: "night_light_drain_multiplier";
      multiplier: number;
      durationSec?: number;
      reapply?: "refresh_duration";
    }
  | {
      trigger: "owned";
      type: "set_combat_stat";
      stat: "attackDamage" | "attackRangeTiles";
      value: number;
    }
  | {
      trigger: "owned";
      type: "add_owned_stat";
      stat: OwnedStatName;
      value: number;
    }
  | {
      trigger: "owned";
      type: "periodic_block";
      cooldownSec: number;
    }
  | {
      trigger: "owned";
      type: "light_radius_multiplier";
      multiplier: number;
    }
  | {
      trigger: "place";
      type: "ignite_relay";
      targetType: string;
      radiusTiles: number;
      consumeCount: number;
    }
  | {
      trigger: "owned" | "interact";
      type: "quest_requirement" | "ignite_beacon";
      targetId: string;
      requiredCount: number;
    };

export interface ItemDef {
  id: string;
  name: string;
  type: string;
  maxStack: number;
  effects: ItemEffect[];
  description: string;
}

type RecipeOutput =
  | { type: "item"; id: string; count: number }
  | { type: "camp_level"; level: number };

export interface RecipeDef {
  starterUnlocked?: boolean;
  unlockOnPickup?: string[];
  unlockOnCampProject?: string[];
  id: string;
  name: string;
  stationId: string;
  minCampLevel: number;
  inputs: Record<string, number>;
  output: RecipeOutput;
  constraints?: {
    uniqueOutput?: boolean;
    inventoryCapSource?: string;
    exactCampLevel?: number;
  };
}

export type TileId = keyof typeof tiles;
export interface TileDef {
  readonly id: TileId;
  readonly code: number;
}

export interface CampfireEventDef {
  readonly id: string;
  readonly kind: "memory" | "traveler";
  readonly text: string;
  readonly speaker?: string;
  readonly when?: "night";
}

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
