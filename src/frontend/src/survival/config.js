import configData from "../data/survivalConfig.json";
import facilityData from "../data/survivalFacilities.json";

export const WIDTH = 50;
export const HEIGHT = 32;
export const SIZE = 16;
export const MAX_HP = 6;
export const WATER_CAPACITY = 6;

export const CLOCK_STEP_MINUTES = 5;
export const BEACON_PROTECTION_TILES =
  facilityData.facilities.miniBeacon.radius / SIZE;

export const INTERACT_REACH = 5 * SIZE;
export const PICKUP_REACH = 3 * SIZE;
export const HOLD_DELAY = 0.28;
export const HARVEST_INTERVAL = 0.35;
export const TILL_INTERVAL = 0.25;
export const PLACE_INTERVAL = 0.15;
export const DROP_TIME = 0.38;
export const FISHING_REACH = SIZE * 2;
export const campReturnWoodLoss = (wood) => wood - Math.ceil(wood * 0.75);

export const {
  tileColors,
  enemySpecs,
  dayStages,
  raidWeakness,
  raidAdvice,
  buildLightRadius,
} = configData;

export const point = (x, y) => ({ x: x * SIZE + 8, y: y * SIZE + 8 });
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export const hash = (x, y, s = 0) => {
  const v =
    Math.imul(x + 83, 374761393) ^
    Math.imul(y + 31, 668265263) ^
    Math.imul(s + 4, 1686049);
  return (((v ^ (v >>> 13)) >>> 0) % 997) / 997;
};

export const rgb = (color, alpha = 1) =>
  `rgba(${color.map(Math.round).join(",")},${alpha})`;

export const easeOut = (t) => 1 - (1 - t) * (1 - t);
export const easeInOut = (t) => t * t * (3 - 2 * t);

export function createSurvivalCatalogConfig({
  contentById,
  contentEntry,
  contentId,
  defineContent,
  tuning,
  hearth,
  survivalRecipeData,
  survivalRecipes,
  COAL_VEIN,
}) {
  const terrainContent = Array.from({ length: COAL_VEIN + 1 }, (_, tile) =>
    contentEntry("terrain", tile),
  );
  const altars = configData.altars.map(([id, x, y, color, region, sealKey]) =>
    defineContent("altar", id, {
      x,
      y,
      color,
      region,
      guard: id,
      sealId: contentId("pickup", sealKey),
    }),
  );
  const defineSite = (id, x, y, extra) =>
    defineContent("site", id, { x, y, type: id, ...extra });
  const camp = defineSite("camp", 6, 16);
  const gate = defineSite("gate", 35, 16);
  const core = defineContent("pickup", "core", { x: 45, y: 16, type: "core" });
  const commissionBoard = defineSite("board", 5, 15, { color: "#f1c283" });
  const landmarks = configData.landmarks.map(({ id, x, y, color, notes }) =>
    defineContent("landmark", id, { id, x, y, type: "landmark", color, notes }),
  );
  const henId = contentId("creature", "hen");
  const sheepId = contentId("creature", "sheep");

  const basicStock = { ...configData.basicStock, water: WATER_CAPACITY };
  const initialStock = { ...basicStock };
  for (const entry of contentById.values()) {
    if (entry.group === "stock") initialStock[entry.key] ??= 0;
  }
  const stockLabels = Object.fromEntries(
    Object.keys(initialStock).map((key) => [
      key,
      contentEntry("stock", key).name,
    ]),
  );
  const provisions = {
    driedHerb: { health: hearth.herbHealing, warmth: hearth.herbWarmthSec },
    ...configData.provisions,
  };
  const survivalStockKey = (id) => (id === "charcoal" ? "coal" : id);
  const gardenRecipeIds = new Set(configData.gardenRecipeIds);
  const gardenRecipes = Object.fromEntries(
    survivalRecipeData.recipes
      .filter((recipe) => gardenRecipeIds.has(recipe.id))
      .map((recipe) => [
        recipe.output.id,
        {
          cost: Object.fromEntries(
            Object.entries(recipe.inputs).map(([id, count]) => [
              survivalStockKey(id),
              count,
            ]),
          ),
          count: recipe.output.count,
          camp: true,
        },
      ]),
  );
  const recipes = { ...gardenRecipes, ...structuredClone(survivalRecipes) };
  for (const [id, recipe] of Object.entries(survivalRecipes)) {
    if (recipe.provision) provisions[id] = recipe.provision;
  }
  for (const recipe of Object.values(recipes)) {
    if (!recipe.camp) continue;
    if (recipe.cost.coal) {
      recipe.cost.coal = Math.ceil(
        recipe.cost.coal * tuning.fuelConsumptionMultiplier,
      );
    }
  }
  const defineContentMap = (group, entries) =>
    Object.fromEntries(
      Object.entries(entries).map(([id, data]) => [
        id,
        defineContent(group, id, data),
      ]),
    );
  const plans = defineContentMap("build", configData.plans);
  const technologies = defineContentMap("tech", configData.technologies);
  const { technologyBranches } = configData;
  const wateringCanId = contentId("tool", "can");
  const defaultQuickbar = [
    null,
    contentId("stock", "seed"),
    wateringCanId,
    contentId("stock", "wood"),
    contentId("stock", "stone"),
    null,
    null,
    null,
  ];
  const plotId = contentId("site", "plot");
  const wheatCropId = contentId("crop", "wheat");

  return {
    terrainContent,
    altars,
    camp,
    gate,
    core,
    commissionBoard,
    landmarks,
    henId,
    sheepId,
    basicStock,
    initialStock,
    stockLabels,
    provisions,
    survivalStockKey,
    recipes,
    plans,
    technologies,
    technologyBranches,
    wateringCanId,
    defaultQuickbar,
    plotId,
    wheatCropId,
  };
}

export const wildForageYield = 2;
