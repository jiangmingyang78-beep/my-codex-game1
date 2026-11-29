import {
  playtestSaveGeneration,
  scopedSaveKey,
} from "../core/playtestSaveScope.ts";
import { encounterProgressForSave } from "../core/save.ts";
import { readWinterNeeds } from "../systems/survival.ts";
import { critterGroundForSave } from "../systems/survival/campCritterWork.ts";
import { normalizeCampProjects } from "../systems/survival/campProjects.ts";
import { readCampfireStoryState } from "../systems/survival/campfireEvents.ts";
import {
  CAMP_LANDMARK,
  landmarkId,
  normalizeLandmarks,
} from "../systems/survival/landmarks.ts";
import { serializePlants } from "../systems/survival/plantSystem.ts";
import { readPeacefulVisit } from "../systems/survival/raidSpawn.ts";
import { survivalCellKey as cellKey } from "../systems/survival/survivalBiomes.ts";
import { seedFromText as parseSeedFromText } from "../systems/survival/survivalNoise.ts";
import { serializeWeather } from "../systems/survival/weatherSystem.ts";
import {
  SURVIVAL_PRESETS,
  readSurvivalComfort,
  scaledStock,
} from "../systems/survivalTuning.ts";
import { LEGACY_STAGE_SECONDS, STAGE_SECONDS, point } from "./config.js";

const worldIdLimit = 2 ** 32;

const mapRecordEntries = (record, toEntry) =>
  Object.fromEntries(Object.entries(record).map(toEntry));

export function createSurvivalSave({
  $,
  mode,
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
  getState,
  setPhase,
  setMessage,
  clearGameplayInput,
}) {
  const SAVE_VERSION = 8;
  const saveKey = scopedSaveKey("emberwood-survival-1");
  const worldCatalogKey = scopedSaveKey("emberwood-worlds");
  const worldChoiceKey = scopedSaveKey("emberwood-world-choice");
  const worldSlot = (id) => (id === "classic" ? saveKey : `${saveKey}-${id}`);
  const validWorldId = (id) =>
    id === "classic" ||
    (typeof id === "string" &&
      /^\d{1,10}$/.test(id) &&
      Number(id) < worldIdLimit);
  const worldBackups = new Map();
  const knownWorlds = new Set();
  let activeWorld = "classic";

  try {
    const catalog = JSON.parse(localStorage.getItem(worldCatalogKey) || "[]");
    if (Array.isArray(catalog)) {
      for (const id of catalog) {
        if (validWorldId(id)) knownWorlds.add(id);
      }
    }
    const previous = localStorage.getItem(worldChoiceKey);
    if (validWorldId(previous)) activeWorld = previous;
  } catch {}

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
    return {
      seed,
      generationVersion: 3,
      encounterProgress: encounterProgressForSave(null),
      generationDensity: tuning.resourceDensity,
      stock: scaledStock(
        preset.cozyMode
          ? { ...initialStock, pineNeedles: 1, sweetPotato: 1 }
          : initialStock,
        tuning.startingSupplyMultiplier,
      ),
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
    if (entry?.group !== group)
      throw new Error(`Invalid save slot: ${group} / ${id}`);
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

  function writeSave(report = false) {
    const {
      survival,
      player,
      enemies,
      fishing,
      elementGrid,
      weatherState,
      plantRegistry,
      survivalViews,
      critterWork,
    } = getState();
    if (mode !== "survival" || !survival) return false;
    try {
      const { x, y, hp, dx, dy } = player;
      survival.iceFishingRng = fishing.rngState;
      survival.elements = elementGrid.toJSON();
      survival.weather = serializeWeather(weatherState);
      survival.plants = serializePlants(plantRegistry);
      const encounterEntries = [];
      const raiders = [];
      for (const e of enemies) {
        if (!(e.hp > 0)) continue;
        if (e.encounterEnemyKey)
          encounterEntries.push([
            e.encounterEnemyKey,
            { x: e.x, y: e.y, hp: e.hp },
          ]);
        if (e.raid)
          raiders.push({
            id: e.enemyId,
            x: e.x,
            y: e.y,
            hp: e.hp,
            stakeAt: e.stakeAt,
            raidApproachReached: e.raidApproachReached,
          });
      }
      const encounterEnemies = Object.fromEntries(encounterEntries);
      const stock = survivalViews.stockForSave(survival.stock);
      const groundItems = critterGroundForSave(
        critterWork,
        survival.groundItems,
        survival.age,
      );
      const critterWorkClock =
        critterWork.nextAt === undefined
          ? undefined
          : { nextAt: critterWork.nextAt, round: critterWork.round };
      const savedSurvival = convertSurvivalSave(
        {
          ...survival,
          stock,
          groundItems,
          critterWorkClock,
          encounterEnemies,
          raiders,
        },
        true,
      );
      const serialized = JSON.stringify({
        version: SAVE_VERSION,
        survival: savedSurvival,
        hero: { x, y, hp, dx, dy },
      });
      worldBackups.set(activeWorld, serialized);
      localStorage.setItem(worldSlot(activeWorld), serialized);
      if (report) setMessage("Survival progress saved.");
      return true;
    } catch {
      if (report)
        setMessage(
          "The browser cannot write to the archive. You can continue during this opening.",
        );
      return false;
    }
  }

  function readSave(id = activeWorld) {
    try {
      const state = JSON.parse(
        worldBackups.get(id) || localStorage.getItem(worldSlot(id)) || "null",
      );
      const compatibleVersion =
        playtestSaveGeneration === null
          ? Number.isInteger(state?.version) &&
            state.version >= 1 &&
            state.version <= SAVE_VERSION
          : state?.version === SAVE_VERSION;
      if (
        compatibleVersion &&
        state.survival?.stock &&
        Number.isFinite(state.survival.age) &&
        state.hero
      ) {
        const { survival: loaded } = state;
        if (state.version === 1)
          loaded.age *= STAGE_SECONDS / LEGACY_STAGE_SECONDS;
        loaded.seed ??= null;
        loaded.groundItems ??= {};
        if (state.version >= 6)
          state.survival = convertSurvivalSave(loaded, false);
        else {
          for (const animal of loaded.animals)
            animal.kind = contentId("creature", animal.kind);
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
        data.encounterProgress = encounterProgressForSave(
          data.encounterProgress,
        );
        data.landmarks = normalizeLandmarks(data.landmarks);
        if (
          !data.encounterProgress.discovered.includes(data.landmarkTarget) &&
          !data.landmarks.some(
            (mark) => landmarkId(mark) === data.landmarkTarget,
          )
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
    } catch {}
    return null;
  }

  function randomWorldId() {
    let id;
    do {
      id = String(Math.floor(Math.random() * worldIdLimit));
    } while (knownWorlds.has(id));
    return id;
  }

  const seedFromText = (text) => parseSeedFromText(text, randomWorldId);
  const worldLabel = (id) =>
    id === "classic" ? "Old Woodland" : `Seeds ${id}`;

  function registerWorld() {
    knownWorlds.add(activeWorld);
    try {
      localStorage.setItem(worldCatalogKey, JSON.stringify([...knownWorlds]));
      localStorage.setItem(worldChoiceKey, activeWorld);
    } catch {}
  }

  function openWorldPicker() {
    const { phase, craftJob } = getState();
    if (mode !== "survival" || phase !== "play" || craftJob) return;
    setPhase("worlds");
    clearGameplayInput();
    const options = [];
    for (const id of new Set([...knownWorlds, "classic"])) {
      if (readSave(id))
        options.push(`<option value="${id}">${worldLabel(id)}</option>`);
    }
    const savedWorlds = $("savedWorlds");
    savedWorlds.innerHTML = options.join("");
    savedWorlds.value = activeWorld;
    $("seedInput").value = "";
    $("survivalPreset").value = "standard";
    $("worldDialog").showModal();
  }

  return {
    SAVE_VERSION,
    validWorldId,
    getActiveWorld: () => activeWorld,
    setActiveWorld: (id) => {
      activeWorld = id;
    },
    worldLabel,
    randomWorldId,
    seedFromText,
    quickItem,
    normalizeQuickbar,
    makeSurvival,
    keyFromContentId,
    convertSurvivalSave,
    writeSave,
    readSave,
    registerWorld,
    openWorldPicker,
  };
}
