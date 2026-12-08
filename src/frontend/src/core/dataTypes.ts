import type { adventureSchemas } from "./schema/adventure";
import type { configurationSchemas } from "./schema/configuration";
/** Types inferred from the authored-data schemas. Enemy attack is normalized at load. */
import type { attackSchema, enemiesSchema, moveSchema } from "./schema/enemies";
import type { InferCheck } from "./schemaChecks";

export type { GameData, ItemDef, ItemEffect, RecipeDef } from "./itemTypes";
type EnemyRow = InferCheck<typeof enemiesSchema>["enemies"][number];
export type AttackMove = InferCheck<typeof moveSchema>;
export type EnemyAttack = InferCheck<typeof attackSchema>;
export type EnemyDef = Omit<EnemyRow, "attack"> & { attack: EnemyAttack };
export type EnemyPhaseStage = NonNullable<EnemyRow["phases"]>[number];
export type DropDef = EnemyRow["drops"][number];
export type Faction = NonNullable<EnemyRow["faction"]>;
export type EncounterRewardDef = InferCheck<
  typeof enemiesSchema
>["encounterRewards"][number];

export type RegionsFile = InferCheck<typeof adventureSchemas.regions>;
export type HeroDef = InferCheck<
  typeof adventureSchemas.heroes
>["heroes"][number];
export type HeroUnlock = HeroDef["unlock"];
export type LoreData = InferCheck<typeof adventureSchemas.lore>;
export type CatalogDefinitions = InferCheck<
  typeof configurationSchemas.catalogDefinitions
>;
export type BalanceData = Omit<
  InferCheck<typeof configurationSchemas.balance>,
  "survival"
> & {
  survival: import("../systems/survivalOverrides").SurvivalTuning;
};
