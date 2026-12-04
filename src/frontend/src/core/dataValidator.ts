import type { DifficultyContract } from "@/systems/combat/difficultyContracts";
import type { EmberBoon } from "@/systems/combat/emberBoons";
import {
  validateAdventureHeroReferences,
  validateAdventureWorldReferences,
  validateLoreReferences,
} from "./adventureWorldReferences";
import { DataIssues } from "./dataIssues";
import { catalogIds, index, keys, reference, refs } from "./dataReferences";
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
import { buildRegistries, validateRecipeItems } from "./registryChecks";
import { DataIssue, invalid } from "./schemaChecks";
import { validateEncounterReferences } from "./schemas/encounterPieces";
import { validateMythReferences } from "./schemas/mythReferences";
import { ADVENTURE_SPECIAL_IDS } from "./specialEnemyIds";
import { validateSurvivalReferences } from "./survivalDataValidator";

type RawFiles = typeof dataFiles;
type Files = Omit<
  RawFiles,
  | "items"
  | "recipes"
  | "regions"
  | "heroes"
  | "enemies"
  | "emberBoons"
  | "difficultyContracts"
> & {
  items: { items: ItemDef[] };
  emberBoons: { boons: EmberBoon[] };
  difficultyContracts: { contracts: DifficultyContract[] };
  recipes: { recipes: RecipeDef[] };
  regions: RegionsFile;
  heroes: { heroes: HeroDef[]; defaultHeroId: string };
  enemies: { enemies: EnemyDef[]; encounterRewards: EncounterRewardDef[] };
};
type Inputs = Record<keyof Files, unknown>;
export function validateGameData(input: Inputs): GameData {
  const issues = new DataIssues();
  // Check raw JSON before reading a field or publishing a runtime index.
  for (const file of Object.keys(schemas) as (keyof Files)[])
    issues.check(() =>
      schemas[file](input[file], `${file}.json`, issues.report),
    );
  issues.finish(input);
  try {
    return validateReferences(input as Files, issues);
  } catch (error) {
    if (!(error instanceof DataIssue)) throw error;
    issues.report(error);
    issues.finish(input);
    throw error;
  }
}

function validateReferences(files: Files, issues: DataIssues): GameData {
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
  const items = index(
    itemList,
    (r) => r.id,
    "items.json.items",
    "id",
    issues.report,
  );
  const recipes = index(
    recipeList,
    (r) => r.id,
    "recipes.json.recipes",
    "id",
    issues.report,
  );
  const enemies = index(
    enemyList,
    (r) => r.id,
    "enemies.json.enemies",
    "id",
    issues.report,
  );
  const encounters = index(
    rewards,
    (r) => r.encounterId,
    "enemies.json.encounterRewards",
    "encounterId",
    issues.report,
  );
  const registries = buildRegistries(files, enemyList, rewards, issues);
  validateRecipeItems(recipeList, items, issues);
  const pickups = validateEnemyDrops(enemyList, rewards, items, issues.report);
  issues.check(() => validateProgressionReferences(files, items, regionList));
  issues.finish(files);
  const regions = index(regionList, (r) => r.id, "regions.json.regions");
  const heroes = index(files.heroes.heroes, (r) => r.id, "heroes.json.heroes");
  const plants = index(files.plants.plants, (r) => r.id, "plants.json.plants");
  const stock = new Set(
    Object.values(files.survivalCatalog)
      .flat()
      .filter((row) => row[1] === "stock")
      .map((row) => row[2]),
  );
  validateMythReferences(files, items, stock);
  validateEncounterReferences(
    files.encounters.setPieces ?? [],
    items,
    stock,
    enemies,
    plants,
  );
  const weather = index(
    files.weather.weathers,
    (r) => r.id,
    "weather.json.weathers",
  );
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
  const specialIds = new Set<string>(ADVENTURE_SPECIAL_IDS);
  enemyList.forEach((e, i) => {
    const path = `enemies.json.enemies[${i}]`;
    refs(regions, e.regionIds, `${path}.regionIds`);
    if (e.specialKey) reference(specialIds, e.specialKey, `${path}.specialKey`);
  });
  rewards.forEach((r, i) => {
    const p = `enemies.json.encounterRewards[${i}]`;
    reference(regions, r.regionId, `${p}.regionId`);
    r.members.forEach((m, j) =>
      reference(enemies, m.enemyId, `${p}.members[${j}].enemyId`),
    );
  });
  const { defaultHeroId } = files.heroes;
  validateAdventureHeroReferences({ defaultHeroId, heroes, items, enemies });
  const lore = files.lore;
  validateLoreReferences(
    lore,
    balance,
    files.catalogDefinitions.legacyAssetReferences,
    regions,
    items,
  );
  validateAdventureWorldReferences({
    balance,
    regionsFile: files.regions,
    recipeList,
    pickups,
    encounterWeights:
      (files.encounters as { weights?: Record<string, number> }).weights ?? {},
    encounters,
    enemies,
    heroes,
    items,
    recipes,
    regions,
  });
  validateSurvivalReferences(files, items, enemies, plants, weather, pickups);
  return {
    ...registries,
    balance,
    difficultyContracts: index(
      files.difficultyContracts.contracts,
      (contract) => contract.id,
      "difficultyContracts.json.contracts",
    ),
    emberBoons: index(
      files.emberBoons.boons,
      (b) => b.id,
      "emberBoons.json.boons",
    ),
    catalog,
    items,
    itemList,
    recipes,
    recipeList,
    enemies,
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
