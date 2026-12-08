import survivalSfx from "@/data/survivalSfx.json";
import type { DifficultyContract } from "@/systems/combat/difficultyContracts";
import type { EmberBoon } from "@/systems/combat/emberBoons";
import {
  validateAdventureHeroReferences,
  validateAdventureWorldReferences,
  validateLoreReferences,
} from "./adventureWorldReferences";
import type { AiBlueprints } from "./ai/aiSchema";
import { compileEnemyAi } from "./ai/compileEnemyAi";
import { catalogIds, index } from "./dataReferences";
import { schemas } from "./dataSchemas";
import type {
  BalanceData,
  CatalogDefinitions,
  EncounterRewardDef,
  EnemyDef,
  GameData,
  HeroDef,
  ItemDef,
  RecipeDef,
  RegionsFile,
} from "./dataTypes";
import { validateEnemyDrops, validateEnemySeeds } from "./enemyValidation";
import type { dataFiles } from "./gameData";
import { validateProgressionReferences } from "./progressionReferences";
import { buildRegistries } from "./registryChecks";
import { validateCrossReferences } from "./schema/crossRefGraph";
import { validateEncounterReferences } from "./schema/encounterPieces";
import { validateMythReferences } from "./schema/mythReferences";
import { prepareBlueprints } from "./schema/prepareBlueprints";
import { DataIssue, DataIssues, invalid } from "./schemaChecks";
import { validateSurvivalReferences } from "./survivalDataValidator";

type RawFiles = typeof dataFiles;
type Files = Omit<
  RawFiles,
  | "items"
  | "recipes"
  | "regions"
  | "heroes"
  | "enemyAiBlueprints"
  | "enemies"
  | "difficultyContracts"
  | "emberBoons"
> & {
  items: { items: ItemDef[] };
  difficultyContracts: { contracts: DifficultyContract[] };
  emberBoons: { boons: EmberBoon[] };
  recipes: { recipes: RecipeDef[] };
  regions: RegionsFile;
  heroes: { heroes: HeroDef[]; defaultHeroId: string };
  enemyAiBlueprints: AiBlueprints;
  enemies: {
    enemies: EnemyDef[];
    encounterRewards: EncounterRewardDef[];
  };
};
export type DataInputs = Record<keyof Files, unknown>;

export function validateGameData(input: DataInputs): GameData {
  return validatePreparedGameData(prepareBlueprints(input), {}, input).data;
}

export function validatePreparedGameData(
  input: DataInputs,
  auxiliary: Readonly<Record<string, unknown>> = {},
  authored: Readonly<Record<string, unknown>> = input,
) {
  const issues = new DataIssues();
  for (const file of Object.keys(schemas) as (keyof Files)[])
    issues.check(() =>
      schemas[file](input[file], `${file}.json`, issues.report),
    );
  issues.finish(input);
  const datasets = { survivalSfx, ...auxiliary, ...input };
  const graph = validateCrossReferences(datasets, authored);
  for (const issue of [...graph.duplicates, ...graph.dangling])
    issues.report(issue);
  issues.finish(datasets);
  try {
    return {
      data: validateReferences(
        input as Files,
        issues,
        auxiliary.encounterLevels,
      ),
      graph,
    };
  } catch (error) {
    if (!(error instanceof DataIssue)) throw error;
    issues.report(error);
    issues.finish(input);
    throw error;
  }
}

function validateReferences(
  files: Files,
  issues: DataIssues,
  levels: unknown,
): GameData {
  const balance = files.balance as BalanceData;
  const ring = balance.survival;
  if (
    !(
      ring.minSpawnRadius < ring.maxSpawnRadius &&
      ring.maxSpawnRadius < ring.despawnRadius
    )
  )
    invalid(
      "balance.json.survival",
      "expected minSpawnRadius < maxSpawnRadius < despawnRadius",
    );
  const catalog: CatalogDefinitions = files.catalogDefinitions;
  const itemList = files.items.items;
  const recipeList = files.recipes.recipes;
  const { regions: regionList, worldObjects, dawnRenewal } = files.regions;
  const enemyList = files.enemies.enemies.map((enemy) => ({
    ...enemy,
    attack: enemy.attack ?? {},
  }));
  const rewards = files.enemies.encounterRewards;
  const items = index(itemList, (row) => row.id);
  const recipes = index(recipeList, (row) => row.id);
  const enemies = index(enemyList, (row) => row.id);
  const encounters = index(rewards, (row) => row.encounterId);
  const registries = buildRegistries(files, enemyList, rewards);
  validateEnemyDrops(enemyList, rewards, items, issues.report);
  issues.check(() => validateProgressionReferences(files));
  issues.finish(files);
  const regions = index(regionList, (r) => r.id);
  const heroes = index(files.heroes.heroes, (r) => r.id);
  const plants = index(files.plants.plants, (r) => r.id);
  const stock = new Set(
    Object.values(files.survivalCatalog)
      .flat()
      .filter((row) => row[1] === "stock")
      .map((row) => row[2]),
  );
  validateMythReferences(files);
  validateEncounterReferences(
    files.encounters.setPieces ?? [],
    items,
    stock,
    enemies,
    plants,
    levels,
  );
  const weather = index(files.weather.weathers, (row) => row.id);
  for (const [field, table] of [
    ["itemIds", items],
    ["recipeIds", recipes],
    ["enemyIds", enemies],
    ["regionIds", regions],
    ["heroIds", heroes],
    ["plantIds", plants],
    ["weatherIds", weather],
  ] as const)
    catalogIds(catalog[field], table, field);

  validateEnemySeeds(enemyList);
  compileEnemyAi(enemies, files.enemyAiBlueprints);
  const { defaultHeroId } = files.heroes;
  validateAdventureHeroReferences({ defaultHeroId, heroes, items });
  const lore = files.lore;
  validateLoreReferences(lore, regions);
  validateAdventureWorldReferences({ balance, regionList, enemies });
  validateSurvivalReferences(files);
  return {
    ...registries,
    balance,
    difficultyContracts: index(
      files.difficultyContracts.contracts,
      (row) => row.id,
    ),
    emberBoons: index(files.emberBoons.boons, (row) => row.id),
    catalog,
    items,
    itemList,
    recipes,
    recipeList,
    enemies,
    enemyAiBlueprints: files.enemyAiBlueprints,
    encounters,
    regions,
    regionList,
    heroes,
    defaultHeroId,
    lore,
    worldObjects,
    dawnRenewal,
    tileSize: balance.world.tileSizePx,
    relaySocketIds: regionList.flatMap((r) =>
      r.relaySocketId ? [r.relaySocketId] : [],
    ),
  };
}
