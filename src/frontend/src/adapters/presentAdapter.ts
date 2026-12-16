import { loadDataFiles } from "@/core/gameData";
import { playtestSaveGeneration } from "@/core/saveMigration";
import { parseSurvivalFile } from "@/core/survivalSaveTransfer";
import { loadSurvivalTuning } from "@/game/runtime/loadSurvivalTuning";
import { createSurvivalCatalogConfig } from "@/survival/config.js";
import { createContentRegistry } from "@/survival/contentRegistry.js";
import { createSaveCodec } from "@/survival/saveCodec.js";
import { hearth } from "@/systems/survival/campProjects";
import { COAL_VEIN } from "@/systems/survival/survivalBiomes";
import type { Form } from "@/timeline/types";

export async function presentCodec() {
  const data = loadDataFiles();
  const tuning = await loadSurvivalTuning(
    fetch,
    new URL("./survival-balance.json", location.href).href,
  );
  const registry = createContentRegistry(data.survivalCatalog);
  const catalog = createSurvivalCatalogConfig({
    ...registry,
    tuning,
    hearth,
    COAL_VEIN,
    survivalRecipeData: data.recipes,
    survivalRecipes: data.survivalRecipes,
  });
  return createSaveCodec({ ...registry, ...catalog, tuning, SAVE_VERSION: 8 });
}
export const presentAdapter = {
  inspect(raw: string, form: Form) {
    if (form.era !== "present" || form.kind !== "survivor")
      throw new Error("invalid survivor");
    const { payload } = parseSurvivalFile(raw, playtestSaveGeneration);
    const { x, y, hp } = payload.hero as Record<string, number>;
    return { x, y, hp };
  },
};
