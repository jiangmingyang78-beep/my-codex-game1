import { bundleMilestones } from "../core/bundleMilestoneSystem.ts";
import { playtestSaveGeneration } from "../core/playtestSaveScope.ts";
import { deserializeWorld } from "../core/rleSaveCodec.ts";
import { encounterProgressForSave } from "../core/save.ts";
import { readSurvivalCondition } from "../core/survivalCouplingSystem.ts";
import { readMythState } from "../systems/myth/mythState.ts";
import { readWinterNeeds } from "../systems/survival.ts";
import { normalizeCampProjects } from "../systems/survival/campProjects.ts";
import { readCampfireStoryState } from "../systems/survival/campfireEvents.ts";
import {
  facilities,
  packRules,
  readFacility,
} from "../systems/survival/facilities.ts";
import {
  CAMP_LANDMARK,
  landmarkId,
  normalizeLandmarks,
} from "../systems/survival/landmarks.ts";
import { readPeacefulVisit } from "../systems/survival/raidSpawn.ts";
import { readSupplyLedger } from "../systems/survival/supplyRoutes.ts";
import {
  CURRENT_SURVIVAL_GENERATION,
  survivalCellKey as cellKey,
} from "../systems/survival/survivalBiomes.ts";
import {
  SURVIVAL_PRESETS,
  readSurvivalComfort,
  scaledStock,
} from "../systems/survivalTuning.ts";
import { point } from "./config.js";
import { readTerrainChanges } from "./worldGridPersistence.js";

const mapRecordEntries = (record, toEntry) =>
  Object.fromEntries(Object.entries(record).map(toEntry));

export function createSaveCodec({
  contentById,
  contentId,
  initialStock,
  stockLabels,
  defaultQuickbar,
  wateringCanId,
  plotId,
  wheatCropId,
  henId,
  sheepId,
  tuning,
  SAVE_VERSION,
}) {
  function quickItem(id) {
    const entry = contentById.get(id);
    if (entry?.group === "stock" || id === wateringCanId) return entry;
  }

  function normalizeQuickbar(saved) {
    if (!Array.isArray(saved)) return defaultQuickbar.slice();
    const bar = [null];
    for (let index = 1; index < defaultQuickbar.length; index++) {
      const id = saved[index];
      bar.push(quickItem(id) && !bar.includes(id) ? id : null);
    }
    return bar;
  }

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

  function keyFromContentId(group, id) {
    const entry = contentById.get(id);
    if (entry?.group !== group) {
      throw new Error(`Invalid save slot: ${group} / ${id}`);
    }
    return entry.key;
  }

  function convertSurvivalSave(data, encode) {
    const convert = encode ? contentId : keyFromContentId;
    const mapStock = (stock) =>
      mapRecordEntries(stock, ([key, count]) => [convert("stock", key), count]);
    const builds = mapRecordEntries(data.builds, ([cell, key]) => [
      cell,
      convert("build", key),
    ]);
    const groundItems = mapRecordEntries(data.groundItems, ([cell, pile]) => [
      cell,
      { ...pile, items: mapStock(pile.items) },
    ]);
    const packSlots = (data.packSlots ?? []).map((stack) =>
      stack ? { ...stack, id: convert("stock", stack.id) } : null,
    );
    const facilityStates = mapRecordEntries(
      data.facilityStates ?? {},
      ([cell, state]) => [
        cell,
        { ...state, stock: mapStock(state.stock ?? {}) },
      ],
    );
    return {
      ...data,
      stock: mapStock(data.stock),
      builds,
      groundItems,
      packSlots,
      facilityStates,
    };
  }

  function hydrateLoadedSave(state) {
    const loaded = state?.survival;
    if (!loaded?.stock || !Number.isFinite(loaded.age) || !state.hero)
      return null;

    const { version } = state;
    const generation = loaded.generationVersion ?? 1;
    const seed = loaded.seed ?? null;
    const validSeed = Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff;
    if (generation === CURRENT_SURVIVAL_GENERATION) {
      if (version !== SAVE_VERSION || !validSeed) return null;
    } else if (
      playtestSaveGeneration !== null ||
      ![1, 2, 3].includes(generation) ||
      !Number.isInteger(version) ||
      version < 1 ||
      version > SAVE_VERSION ||
      (seed !== null && !validSeed)
    ) {
      return null;
    }

    loaded.seed = seed;
    loaded.generationVersion = generation;
    // Version 1 recorded elapsed time when each stage lasted half as long.
    if (version === 1) loaded.age *= 2;
    loaded.groundItems ??= {};
    if (version < 6) {
      for (const animal of loaded.animals)
        animal.kind = contentId("creature", animal.kind);
      for (const plot of Object.values(loaded.plots)) {
        plot.contentId = plotId;
        plot.crop = plot.planted ? wheatCropId : null;
        Reflect.deleteProperty(plot, "planted");
      }
    }
    const data = version >= 6 ? convertSurvivalSave(loaded, false) : loaded;
    data.myth = readMythState(data.myth);
    state.survival = data;
    const layers = deserializeWorld(state.worldGrid);
    state.layers = layers;
    data.removed = layers.terrain
      ? readTerrainChanges(data, layers.terrain)
      : (data.removed ?? []);
    for (const key of Object.keys(stockLabels)) data.stock[key] ??= 0;
    data.packSlots = (data.packSlots ?? []).map((stack) =>
      stack &&
      Object.hasOwn(stockLabels, stack.id) &&
      Number.isSafeInteger(stack.count) &&
      stack.count > 0
        ? { id: stack.id, count: Math.min(stack.count, packRules.stackSize) }
        : null,
    );
    data.facilityStates = Object.fromEntries(
      Object.entries(data.builds ?? {}).flatMap(([cell, kind]) => {
        const def = facilities[kind];
        return def
          ? [[cell, readFacility(def, data.facilityStates?.[cell])]]
          : [];
      }),
    );
    data.bundleProgress = bundleMilestones.read(data.bundleProgress);
    data.quickbar = normalizeQuickbar(data.quickbar);
    data.research ??= [];
    data.supplyLedger = readSupplyLedger(data.supplyLedger);
    data.campProjects = normalizeCampProjects(data.campProjects);
    data.encounterProgress = encounterProgressForSave(data.encounterProgress);
    data.landmarks = normalizeLandmarks(data.landmarks);
    if (
      !data.encounterProgress.discovered.includes(data.landmarkTarget) &&
      !data.landmarks.some((mark) => landmarkId(mark) === data.landmarkTarget)
    ) {
      data.landmarkTarget = CAMP_LANDMARK;
    }
    data.wildPlantTimers ??= {};
    data.wildFeed ??= {};
    data.raidIce ??= [];
    Object.assign(data, readSurvivalComfort(data), readWinterNeeds(data));
    data.survivalCondition = readSurvivalCondition(
      data.survivalCondition ??
        (data.cozyMode ? { temperature: data.temperature } : undefined),
    );
    data.peacefulVisit = readPeacefulVisit(data.peacefulVisit);
    data.campfireStory = readCampfireStoryState(data.campfireStory);
    data.weather ??= null;
    data.plants ??= [];
    state.version = SAVE_VERSION;
    return state;
  }

  return {
    quickItem,
    normalizeQuickbar,
    makeSurvival,
    keyFromContentId,
    convertSurvivalSave,
    hydrateLoadedSave,
  };
}
