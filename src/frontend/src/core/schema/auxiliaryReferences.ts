import type { Definition, ForeignKeys } from "./referenceRules";

export const auxiliaryDefinitions: readonly Definition[] = [
  ["encounterLevels", "encounterLevels", "levels.[].identifier"],
  ["bundleGroups", "bundles", "groups.[].id"],
  ["bundles", "bundles", "groups.[].bundles.[].id"],
  ["survivalTech", "survivalConfig", "technologies.#"],
  ["survivalPlans", "survivalConfig", "plans.#"],
  ["textureKeys", "spriteArt", "[].key"],
  ["soundCues", "survivalSfx", "#"],
  ["omens", "omenReadings", "[].id"],
  ["omenDomains", "omenRules", "domains.#"],
  ["omenSynergies", "omenRules", "synergies.[].id"],
  ["survivalItemArt", "survivalSprites", "itemPatterns.#"],
  ["gearQuality", "adventureGear", "qualities.[].@"],
  ["chestStyles", "adventureGear", "chestStyles.[].@"],
  ["placedResource", "worldOverrides", "addedObjects.[].id"],
  ["placedSpawn", "worldOverrides", "addedSpawns.[].id"],
];

export const auxiliaryReferences: ForeignKeys = {
  adventureGear: {
    "catalog.equipment": ["blades.#", "treasures.[].4.[]"],
    "catalog.chest": ["treasures.[].0"],
    "catalog.blessing": ["blessings.[].0"],
    gearQuality: ["treasures.[].5.[].0"],
    chestStyles: ["treasures.[].3"],
  },
  bundles: {
    bundleGroups: ["groups.[].requires"],
    "catalog.stock": [
      "groups.[].bundles.[].items.#",
      "groups.[].bundles.[].reward.#",
    ],
    "catalog.build": [
      "groups.[].unlocks.[].kind=plan.^.plan",
      "groups.[].bundles.[].plans.[]",
    ],
  },
  encounterLevels: {
    enemies: [
      "levels.[].layerInstances.[].entityInstances.[].__identifier=Enemy.^.fieldInstances.[].__identifier=ref.^.__value",
    ],
    plants: [
      "levels.[].layerInstances.[].entityInstances.[].__identifier=Plant.^.fieldInstances.[].__identifier=ref.^.__value",
    ],
  },
  equipmentIcons: { items: ["patterns.#"] },
  heroSprites: { heroes: ["#"] },
  inkAbility: { tiles: ["tileBaseLuma.#"] },
  omenReadings: { omenDomains: ["[].domain"] },
  omenRules: {
    omenDomains: ["synergies.[].signs.#"],
    weathers: ["rareWeather.[]"],
  },
  survivalConfig: {
    recipes: ["gardenRecipeIds.[]"],
    metaUnlocks: ["plans.*.metaUnlock"],
    survivalTech: [
      "technologies.*.requires",
      "plans.*.tech",
      "technologyBranches.[].nodes.[]",
    ],
    survivalPlans: ["buildLightRadius.#"],
    "catalog.tech": ["technologies.#"],
    "catalog.build": ["plans.#"],
    "catalog.stock": [
      "plans.*.cost.#",
      "plans.*.alternative.#",
      "technologies.*.cost.#",
      "enemyLoot.[].item",
      "basicStock.#",
      "provisions.#",
    ],
    "catalog.altar": ["altars.[].0"],
    "catalog.pickup": ["altars.[].5"],
    "catalog.creature": ["enemySpecs.[].0"],
    "catalog.landmark": ["landmarks.[].id"],
  },
  survivalFacilities: {
    survivalPlans: ["automation.connector", "facilities.#"],
    survivalRecipes: ["facilities.*.kind=process.^.recipe"],
  },
  survivalEcologyArt: {
    "catalog.creature": ["creature.#"],
    "catalog.vein": ["vein.#"],
    "catalog.wildPlant": ["wildPlant.#"],
    "catalog.stock": [
      "creature.*.food",
      "creature.*.alternateFood",
      "creature.*.yield",
    ],
  },
  survivalFrontier: {
    "catalog.wildPlant": ["[].plant"],
    "catalog.creature": ["[].animal"],
    "catalog.vein": ["[].veins.[]"],
    plants: ["[].flora.[]", "[].forage"],
  },
  survivalRockArt: { "catalog.vein|baseRock": ["#"] },
  survivalSprites: { survivalItemArt: ["itemTints.#", "ecologyItemArt.*.0"] },
  tensionDirector: {
    enemies: ["build.fallback.[]", "peak.elites.[]"],
    items: ["reward.[].itemId", "director.respiteItems.[]"],
  },
  worldOverrides: {
    "layoutNodes|layoutRenewable": [
      "removedObjectIds.[]",
      "movedObjects.#",
      "editedObjects.#",
    ],
    enemies: ["addedSpawns.[].enemyId", "editedSpawns.*.enemyId"],
    regions: ["addedSpawns.[].regionId", "editedSpawns.*.regionId"],
    items: ["addedObjects.[].itemId", "editedObjects.*.itemId"],
    layoutSpawns: ["removedSpawnIds.[]", "movedSpawns.#", "editedSpawns.#"],
  },
};
