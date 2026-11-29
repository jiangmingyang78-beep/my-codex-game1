export const WIDTH = 50;
export const HEIGHT = 32;
export const SIZE = 16;
export const MAX_HP = 6;
export const WATER_CAPACITY = 6;

export const LEGACY_STAGE_SECONDS = 12;
export const STAGE_SECONDS = 24;
export const CLOCK_STEP_MINUTES = 5;
export const BEACON_PROTECTION_TILES = 18;

export const INTERACT_REACH = 5 * SIZE;
export const PICKUP_REACH = 3 * SIZE;
export const HOLD_DELAY = 0.28;
export const HARVEST_INTERVAL = 0.35;
export const TILL_INTERVAL = 0.25;
export const PLACE_INTERVAL = 0.15;
export const DROP_TIME = 0.38;
export const FISHING_REACH = SIZE * 2;

export const tileColors = [
  "#213b36",
  "#2b4736",
  "#39483c",
  "#38403e",
  "#23444e",
  "#163b52",
  "#594735",
  "#4b414c",
];

export const pickupsAt = [
  [7, 5],
  [29, 8],
  [8, 24],
  [20, 16],
  [38, 15],
];

export const enemySpecs = [
  ["scout", 12, 7, 2],
  ["moss", 9, 5, 4],
  ["bat", 19, 15, 2],
  ["shield", 22, 19, 4],
  ["shield", 21, 7, 4],
  ["stone", 27, 5, 5],
  ["bat", 12, 22, 2],
  ["frost", 13, 27, 5],
  ["bat", 20, 28, 2],
  ["keeper", 43, 16, 11],
];

export const dayStages = [
  {
    name: "Dawn",
    ambient: [186, 161, 161],
    sky: [251, 151, 117],
    sx: -16,
    sy: 6,
    shade: 0.27,
    glow: 0.66,
  },
  {
    name: "Early morning",
    ambient: [225, 217, 170],
    sky: [255, 208, 121],
    sx: -11,
    sy: 8,
    shade: 0.25,
    glow: 0.42,
  },
  {
    name: "Noon",
    ambient: [248, 249, 220],
    sky: [255, 247, 184],
    sx: 2,
    sy: 5,
    shade: 0.18,
    glow: 0.3,
  },
  {
    name: "Afternoon",
    ambient: [245, 219, 175],
    sky: [255, 193, 102],
    sx: 8,
    sy: 7,
    shade: 0.25,
    glow: 0.41,
  },
  {
    name: "Dusk",
    ambient: [209, 148, 143],
    sky: [255, 132, 79],
    sx: 18,
    sy: 6,
    shade: 0.34,
    glow: 0.77,
  },
  {
    name: "Pine Twilight",
    ambient: [143, 147, 200],
    sky: [192, 132, 229],
    sx: 11,
    sy: 6,
    shade: 0.26,
    glow: 0.91,
  },
  {
    name: "Late night",
    ambient: [102, 124, 177],
    sky: [108, 171, 255],
    sx: -8,
    sy: 9,
    shade: 0.31,
    glow: 1.14,
  },
  {
    name: "Before dawn",
    ambient: [124, 151, 178],
    sky: [110, 211, 218],
    sx: -13,
    sy: 7,
    shade: 0.27,
    glow: 0.93,
  },
];

export const raidWeakness = { ice: "Thin ice", fire: "Fire" };

export const raidAdvice = {
  ice: "Pour canteen water onto the marked approach to lay thin ice for tonight.",
  fire: "Build a brazier beside the marked approach to scorch the path.",
};

export const buildLightRadius = {
  torch: 44,
  brazier: 77,
  emberBrazier: 105,
  miniBeacon: 140,
};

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
  const altars = [
    defineContent("altar", "moss", {
      x: 9,
      y: 7,
      color: "#8bdfaa",
      region: "Mosswood",
      guard: "moss",
      sealId: contentId("pickup", "sealMoss"),
    }),
    defineContent("altar", "stone", {
      x: 26,
      y: 6,
      color: "#f7bd80",
      region: "Redstone",
      guard: "stone",
      sealId: contentId("pickup", "sealStone"),
    }),
    defineContent("altar", "frost", {
      x: 13,
      y: 25,
      color: "#90cfff",
      region: "Frost Pool",
      guard: "frost",
      sealId: contentId("pickup", "sealFrost"),
    }),
  ];
  const camp = defineContent("site", "camp", { x: 6, y: 16, type: "camp" });
  const gate = defineContent("site", "gate", { x: 35, y: 16, type: "gate" });
  const core = defineContent("pickup", "core", { x: 45, y: 16, type: "core" });
  const commissionBoard = defineContent("site", "board", {
    x: 5,
    y: 15,
    type: "board",
    color: "#f1c283",
  });
  const landmarks = [
    defineContent("landmark", "root", {
      id: "root",
      x: 7,
      y: 6,
      type: "landmark",
      color: "#a9d387",
      notes: "The foot of Gugan bypassed the guard's front.",
    }),
    defineContent("landmark", "watch", {
      id: "watch",
      x: 28,
      y: 8,
      type: "landmark",
      color: "#f1a87c",
      notes: "There is a path to the old forest under the watchtower.",
    }),
    defineContent("landmark", "mirror", {
      id: "mirror",
      x: 12,
      y: 24,
      type: "landmark",
      color: "#a8dbef",
      notes:
        "The narrow road along the north side of the ice mirror can reach the altar of the cold.",
    }),
  ];

  const henId = contentId("creature", "hen");
  const sheepId = contentId("creature", "sheep");

  const basicStock = {
    wood: 3,
    stone: 1,
    coal: 0,
    seed: 4,
    water: WATER_CAPACITY,
    wheat: 2,
    egg: 0,
    bread: 2,
    wool: 0,
    bandage: 0,
    boiled: 0,
  };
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
    egg: { hunger: 18 },
    bread: { hunger: 38 },
    boiled: { hunger: 28 },
    bandage: { health: 2 },
    berry: { hunger: 7 },
    frostBerry: { hunger: 9 },
    sandFruit: { hunger: 13 },
    honey: { hunger: 17 },
    trailmix: { hunger: 44 },
    salve: { health: 3 },
    tonic: { health: 4, hunger: 18 },
  };
  const survivalStockKey = (id) => (id === "charcoal" ? "coal" : id);
  const gardenRecipeIds = new Set([
    "craft_ash_compost",
    "craft_ember_mulch",
    "craft_berry_cutting",
  ]);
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
    if (recipe.camp && recipe.cost.coal) {
      recipe.cost.coal = Math.ceil(
        recipe.cost.coal * tuning.fuelConsumptionMultiplier,
      );
    }
  }
  const plans = {
    floor: defineContent("build", "floor", { cost: { wood: 1 } }),
    wall: defineContent("build", "wall", { cost: { wood: 2 } }),
    fence: defineContent("build", "fence", { cost: { wood: 1 } }),
    gate: defineContent("build", "gate", { cost: { wood: 2 } }),
    torch: defineContent("build", "torch", {
      cost: { wood: 1, stone: 1 },
      alternative: { wood: 1, coal: 1 },
    }),
    coop: defineContent("build", "coop", { cost: { wood: 6, stone: 2 } }),
    bed: defineContent("build", "bed", { cost: { wood: 4, wool: 2 } }),
    researchDesk: defineContent("build", "researchDesk", {
      cost: { wood: 3, stone: 1 },
    }),
    brazier: defineContent("build", "brazier", {
      tech: "smithing",
      cost: { wood: 2, stone: 2, coal: 1, clay: 1 },
    }),
    emberBrazier: defineContent("build", "emberBrazier", {
      metaUnlock: "unlock_ember_brazier",
      cost: { wood: 3, stone: 3, coal: 2 },
    }),
    miniBeacon: defineContent("build", "miniBeacon", {
      metaUnlock: "unlock_summit_beacon",
      cost: { wood: 5, stone: 5, iron: 2, coal: 3 },
    }),
  };
  const technologies = {
    workshop: defineContent("tech", "workshop", {
      cost: { wood: 2, stone: 1 },
      detail:
        "Unlock the reeds for the preparation of the equipment for the long-distance journey.",
    }),
    herbalism: defineContent("tech", "herbalism", {
      requires: "workshop",
      cost: { herb: 2, quartz: 1 },
      detail: "Unlock the silver leaf ointment, respond to 3 points of life.",
    }),
    distilling: defineContent("tech", "distilling", {
      requires: "herbalism",
      cost: { frostBerry: 1, frostOre: 1 },
      detail:
        "Unlock the cream leachate, respond to 4 points of life and 18 points of food.",
    }),
    foraging: defineContent("tech", "foraging", {
      requires: "workshop",
      cost: { berry: 2, wood: 1 },
      detail: "Unlock the dry harvest and restore 44 points of food.",
    }),
    trailgear: defineContent("tech", "trailgear", {
      requires: "foraging",
      cost: { fur: 1, shell: 1 },
      detail: "Unlock the far boots, move 12% faster after production.",
    }),
    metallurgy: defineContent("tech", "metallurgy", {
      requires: "workshop",
      cost: { copper: 2, stone: 2 },
      detail:
        "Unlock the copper scavengers and then build a single overshoot each time the quarries are mined.",
    }),
    smithing: defineContent("tech", "smithing", {
      requires: "metallurgy",
      cost: { iron: 2, coal: 1 },
      detail:
        "Unlocking iron-strikes and camp fire pots, increasing near-war injuries and expanding camp lighting.",
    }),
  };
  const technologyBranches = [
    { name: "Herbs", color: "#a9d5a4", nodes: ["herbalism", "distilling"] },
    { name: "Expedition", color: "#eac183", nodes: ["foraging", "trailgear"] },
    { name: "Smelting", color: "#9bcde1", nodes: ["metallurgy", "smithing"] },
  ];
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
