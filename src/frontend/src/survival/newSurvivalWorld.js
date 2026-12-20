import { bundleMilestones } from "../core/bundleMilestoneSystem.ts";
import { encounterProgressForSave } from "../core/save.ts";
import { readSurvivalCondition } from "../core/survivalCouplingSystem.ts";
import { readMythState } from "../systems/myth/mythState.ts";
import { readWinterNeeds } from "../systems/survival.ts";
import { readCampfireStoryState } from "../systems/survival/campfireEvents.ts";
import { CAMP_LANDMARK } from "../systems/survival/landmarks.ts";
import { createPlantLoot } from "../systems/survival/plantSystem.ts";
import { readPeacefulVisit } from "../systems/survival/raidSpawn.ts";
import { readSupplyLedger } from "../systems/survival/supplyRoutes.ts";
import {
  CURRENT_SURVIVAL_GENERATION,
  survivalCellKey as cellKey,
} from "../systems/survival/survivalBiomes.ts";
import { SURVIVAL_PRESETS, scaledStock } from "../systems/survivalTuning.ts";
import { point } from "./config.js";

export function createSurvivalWorldInitializer({
  defaultQuickbar,
  initialStock,
  henId,
  sheepId,
  tuning,
}) {
  function makeSurvival(seed = null, preset = SURVIVAL_PRESETS.standard) {
    const builds = {};
    for (let x = 10; x <= 15; x++) {
      builds[cellKey(x, 17)] = x === 12 ? "gate" : "fence";
      builds[cellKey(x, 21)] = "fence";
    }
    for (let y = 18; y < 21; y++) {
      builds[cellKey(10, y)] = "fence";
      builds[cellKey(15, y)] = "fence";
    }
    builds[cellKey(14, 19)] = "coop";
    const animal = (kind, x, y) => {
      const home = point(x, y);
      return { kind, ...home, home, feed: 0, ready: false };
    };
    const stock = preset.cozyMode
      ? { ...initialStock, pineNeedles: 1, sweetPotato: 1 }
      : initialStock;
    return {
      seed,
      plantLoot: createPlantLoot(seed),
      generationVersion: CURRENT_SURVIVAL_GENERATION,
      myth: readMythState(),
      encounterProgress: encounterProgressForSave(null),
      generationDensity: tuning.resourceDensity,
      stock: scaledStock(stock, tuning.startingSupplyMultiplier),
      quickbar: defaultQuickbar.slice(),
      research: [],
      wildPlantTimers: {},
      wildFeed: {},
      campProjects: {},
      supplyLedger: readSupplyLedger(),
      landmarks: [],
      landmarkTarget: CAMP_LANDMARK,
      raidIce: [],
      ...preset,
      ...readWinterNeeds({}),
      survivalCondition: readSurvivalCondition(),
      peacefulVisit: readPeacefulVisit(),
      campfireStory: readCampfireStoryState(),
      hunger: 100,
      age: 0,
      plots: {},
      builds,
      removed: [],
      open: {},
      groundItems: {},
      packSlots: [],
      facilityStates: {},
      bundleProgress: bundleMilestones.read(),
      animals: [animal(henId, 12, 19), animal(sheepId, 13, 20)],
    };
  }
  return makeSurvival;
}
