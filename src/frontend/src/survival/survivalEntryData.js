import { entryImports } from "./survivalEntryImports.js";

const { loadDataFiles } = entryImports;

export function prepareSurvivalEntryData(run) {
  ({
    iceFishingLoot: run.iceFishingLoot,
    lore: run.lore,
    survivalCatalog: run.catalogDefinitions,
    survivalRecipes: run.survivalRecipes,
    recipes: run.survivalRecipeData,
  } = loadDataFiles());

  run.clearRaidPaths = () => {};
}
