import { playtestSaveGeneration } from "../core/playtestSaveScope.ts";
import { encounterProgressForSave } from "../core/save.ts";
import { readWinterNeeds } from "../systems/survival.ts";
import { normalizeCampProjects } from "../systems/survival/campProjects.ts";
import { readCampfireStoryState } from "../systems/survival/campfireEvents.ts";
import {
  CAMP_LANDMARK,
  landmarkId,
  normalizeLandmarks,
} from "../systems/survival/landmarks.ts";
import { readPeacefulVisit } from "../systems/survival/raidSpawn.ts";
import { survivalCellKey as cellKey } from "../systems/survival/survivalBiomes.ts";
import {
  SURVIVAL_PRESETS,
  readSurvivalComfort,
  scaledStock,
} from "../systems/survivalTuning.ts";
import { LEGACY_STAGE_SECONDS, STAGE_SECONDS, point } from "./config.js";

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
      generationVersion: 3,
      encounterProgress: encounterProgressForSave(null),
      generationDensity: tuning.resourceDensity,
      stock: scaledStock(stock, tuning.startingSupplyMultiplier),
      quickbar: defaultQuickbar.slice(),
      research: [],
      wildPlantTimers: {},
      wildFeed: {},
      campProjects: {},
      landmarks: [],
      landmarkTarget: CAMP_LANDMARK,
      raidIce: [],
      ...preset,
      ...readWinterNeeds({}),
      peacefulVisit: readPeacefulVisit(),
      campfireStory: readCampfireStoryState(),
      hunger: 100,
      age: 0,
      plots: {},
      builds,
      removed: [],
      open: {},
      groundItems: {},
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
    return {
      ...data,
      encounterProgress: encounterProgressForSave(data.encounterProgress),
      stock: mapStock(data.stock),
      builds,
      groundItems,
    };
  }

  function hydrateLoadedSave(state) {
    const compatibleVersion =
      playtestSaveGeneration === null
        ? Number.isInteger(state?.version) &&
          state.version >= 1 &&
          state.version <= SAVE_VERSION
        : state?.version === SAVE_VERSION;
    if (
      !(
        compatibleVersion &&
        state.survival?.stock &&
        Number.isFinite(state.survival.age) &&
        state.hero
      )
    ) {
      return null;
    }
    const { survival: loaded } = state;
    if (state.version === 1) loaded.age *= STAGE_SECONDS / LEGACY_STAGE_SECONDS;
    loaded.seed ??= null;
    loaded.groundItems ??= {};
    if (state.version >= 6) {
      state.survival = convertSurvivalSave(loaded, false);
    } else {
      for (const animal of loaded.animals) {
        animal.kind = contentId("creature", animal.kind);
      }
      for (const plot of Object.values(loaded.plots)) {
        plot.contentId = plotId;
        plot.crop = plot.planted ? wheatCropId : null;
        Reflect.deleteProperty(plot, "planted");
      }
    }
    const data = state.survival;
    for (const key of Object.keys(stockLabels)) data.stock[key] ??= 0;
    data.quickbar = normalizeQuickbar(data.quickbar);
    data.research ??= [];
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
