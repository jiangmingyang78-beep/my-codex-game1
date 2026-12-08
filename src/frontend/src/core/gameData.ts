import balance from "@/data/balance.json";
import campfireEvents from "@/data/campfireEvents.json";
import catalogDefinitions from "@/data/catalogDefinitions.json";
import difficultyContracts from "@/data/difficultyContracts.json";
import elementAttributes from "@/data/elementAttributes.json";
import emberBoons from "@/data/emberBoons.json";
import encounters from "@/data/encounters.json";
import enemies from "@/data/enemies.json";
import enemyAiBlueprints from "@/data/enemyAiBlueprints.json";
import heroes from "@/data/heroes.json";
import iceFishingLoot from "@/data/iceFishingLoot.json";
import items from "@/data/items.json";
import lore from "@/data/lore.json";
import metaUnlocks from "@/data/metaUnlocks.json";
import mythEquipment from "@/data/mythEquipment.json";
import mythEvents from "@/data/mythEvents.json";
import mythFacilities from "@/data/mythFacilities.json";
import mythTrees from "@/data/mythTrees.json";
import plants from "@/data/plants.json";
import recipes from "@/data/recipes.json";
import regions from "@/data/regions.json";
import spatialGradient from "@/data/spatialGradient.json";
import survivalCampProjects from "@/data/survivalCampProjects.json";
import survivalCatalog from "@/data/survivalCatalog.json";
import survivalRecipes from "@/data/survivalRecipes.json";
import survivalRhythm from "@/data/survivalRhythm.json";
import survival_balance from "@/data/survival_balance.json";
import tiles from "@/data/tiles.json";
import weather from "@/data/weather.json";
import type { EnemyDef, GameData, HeroDef } from "./dataTypes";
import { validatePreparedGameData } from "./dataValidator";
import { playtestSaveGeneration, scopedSaveKey } from "./saveMigration";
import { prepareBlueprints } from "./schema/prepareBlueprints";

const authoredDataFiles = {
  balance,
  campfireEvents,
  catalogDefinitions,
  difficultyContracts,
  elementAttributes,
  emberBoons,
  encounters,
  enemies,
  enemyAiBlueprints,
  heroes,
  items,
  iceFishingLoot,
  lore,
  metaUnlocks,
  mythEquipment,
  mythEvents,
  mythFacilities,
  mythTrees,
  plants,
  recipes,
  regions,
  spatialGradient,
  survivalCampProjects,
  survivalCatalog,
  survivalRecipes,
  survivalRhythm,
  survival_balance,
  tiles,
  weather,
};
export const dataFiles = prepareBlueprints(
  authoredDataFiles,
  import.meta.env.DEV,
);

export function buildGameData(): GameData {
  return validatePreparedGameData(dataFiles).data;
}

let cached: GameData | null = null;

/** Memoized game data; all systems read configuration through this object. */
export function loadGameData(): GameData {
  if (!cached) {
    const data = buildGameData();
    const { storage } = data.balance;
    cached =
      playtestSaveGeneration === null
        ? data
        : {
            ...data,
            balance: {
              ...data.balance,
              storage: {
                ...storage,
                runKey: scopedSaveKey(storage.runKey),
                runBackupKey: scopedSaveKey(storage.runBackupKey),
                metaKey: scopedSaveKey(storage.metaKey),
              },
            },
          };
  }
  return cached;
}

/** Raw mode-specific tables share the same startup consistency gate. */
export function loadDataFiles(): typeof dataFiles {
  loadGameData();
  return dataFiles;
}

export function getEnemy(data: GameData, enemyId: string): EnemyDef {
  const enemy = data.enemies.get(enemyId);
  if (!enemy) throw new Error(`Unknown enemy ${enemyId}`);
  return enemy;
}

export function itemName(data: GameData, itemId: string): string {
  return data.items.get(itemId)?.name ?? itemId;
}

export function getHero(
  data: Pick<GameData, "heroes" | "defaultHeroId">,
  heroId = data.defaultHeroId,
): HeroDef {
  const hero = data.heroes.get(heroId);
  if (!hero) throw new Error(`Unknown hero ${heroId}`);
  return hero;
}
