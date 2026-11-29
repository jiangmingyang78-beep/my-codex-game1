import { version } from "../../package.json";
import { loadDataFiles } from "../core/gameData.ts";
import { toVfxEvent } from "../core/vfxBridge.ts";
import { playContextSfx } from "../game/audio/sfx.ts";
import { SurvivalWind } from "../game/audio/survivalWind.ts";
import { breadcrumb, setSnapshotReader } from "../game/diagnostics/report.ts";
import { JuiceBus } from "../game/feedback/juiceBus.ts";
import { createSurvivalRainArt } from "../game/textures/survivalRainArt.ts";
import { createCampfireToastManager } from "../game/ui/toastCampfire.ts";
import { ElementMarks } from "../game/world/ElementMarks.ts";
import { SurvivalEntityViews } from "../game/world/SurvivalEntityViews.ts";
import { readCrossModeUnlocks } from "../shared/metaUnlocks.js";
import { createSurvivalSeedEnemy } from "../shared/monsterCatalog.js";
import { chillSpeed, tickExposure } from "../systems/buffs.ts";
import { insideFireCircle } from "../systems/campCircle.ts";
import {
  MobPool,
  shouldDespawn,
  spawnRadii,
} from "../systems/combat/spawnRules.ts";
import {
  readWinterNeeds,
  tickWinterNeeds,
  winterMovementMultiplier,
} from "../systems/survival.ts";
import {
  campProjectEffects,
  hearth,
  tickHearth,
} from "../systems/survival/campProjects.ts";
import { tickCampfireEvent } from "../systems/survival/campfireEvents.ts";
import { generateLegacyTerrain } from "../systems/survival/legacySurvivalGen.ts";
import {
  raidForecast,
  scheduleRaid,
} from "../systems/survival/nightForecast.ts";
import {
  createPlantRegistry,
  deserializePlants,
  getPlantDef,
  isPlantSolidAt,
  tickPlants,
} from "../systems/survival/plantSystem.ts";
import { winter, winterDay, winterPhase } from "../systems/survival/rhythm.js";
import {
  CHUNK_RADIUS,
  CHUNK_SIZE,
  COAL_VEIN,
  SURVIVAL_BIOMES as biomes,
  survivalCellCoordinates as cellCoordinates,
  survivalCellKey as cellKey,
  inOriginalMap,
  insideSurvivalCamp as insideCamp,
  solidSurvivalTerrain as solidTerrain,
} from "../systems/survival/survivalBiomes.ts";
import {
  applyClassicSurvivalTerrain,
  buildBaseClassicWorld,
  carveCampPassages,
  createSurvivalWorld,
  generateSurvivalTerrain as generateCoreSurvivalTerrain,
} from "../systems/survival/survivalWorldGen.ts";
import { createWeatherRenderer } from "../systems/survival/weatherRenderer.ts";
import {
  createWeatherState,
  deserializeWeather,
  getWeatherModifiers,
  shelterWindLevel,
  tickWeather,
} from "../systems/survival/weatherSystem.ts";
import { survivalRates } from "../systems/survivalOverrides.js";
import {
  SURVIVAL_PRESETS,
  loadWorldTuning,
} from "../systems/survivalTuning.ts";
import {
  ElementGrid,
  elementalRules,
  neighbors,
} from "../systems/world/elementGrid.ts";
import { LightGrid } from "../systems/world/lightGrid.ts";
import { WorldContext } from "../systems/world/worldContext.ts";
import { supportsSnowFootprint } from "../systems/world/worldTypes.ts";
import { createAdventureGear } from "./adventureGear.js";
import { createSurvivalAudio } from "./audio.js";
import { createCampActivities } from "./campActivities.js";
import { createCampTechAndCraft } from "./campTechAndCraft.js";
import { createSurvivalCombat } from "./combat.js";
import {
  MAX_HP,
  SIZE,
  WATER_CAPACITY,
  clamp,
  createSurvivalCatalogConfig,
  dayStages,
  distance,
  point,
} from "./config.js";
import { createContentRegistry } from "./contentRegistry.js";
import { createEcologyAndWildlife } from "./ecologyAndWildlife.js";
import { createFarmingAndActions } from "./farmingAndActions.js";
import { bindSurvivalInputs } from "./inputBindings.js";
import { createSurvivalLighting } from "./lighting.js";
import { createMinimapAndHud } from "./minimapAndHud.js";
import { PT, createSurvivalParticles } from "./particles.js";
import { createRaidsAndEncounters } from "./raidsAndEncounters.js";
import { createSurvivalRenderer } from "./renderer.js";
import { createSurvivalSave } from "./save.js";
import { createTerrainSprites } from "./terrainSprites.js";
import { createTimeAndWeather } from "./timeAndWeather.js";
import { createWorldMap } from "./worldMap.js";

const {
  iceFishingLoot,
  lore,
  survivalCatalog: catalogDefinitions,
  survivalRecipes,
  recipes: survivalRecipeData,
} = loadDataFiles();
let clearRaidPaths = () => {};
const tuning = await loadWorldTuning(() => {
  clearRaidPaths();
});
const rates = survivalRates(tuning);

let crossModeUnlocks = readCrossModeUnlocks();
let weatherState = createWeatherState();
let weatherMods = getWeatherModifiers(weatherState);
let plantRegistry = createPlantRegistry();
const weatherRenderer = createWeatherRenderer();
const rainArt = createSurvivalRainArt();

const $ = (id) => document.getElementById(id);
$("version").textContent = `v${version}`;

const {
  contentById,
  contentEntry,
  contentId,
  defineContent,
  defineContentGroup,
} = createContentRegistry(catalogDefinitions);

const canvas = $("game");
const ctx = canvas.getContext("2d");
const mini = $("map").getContext("2d");
const {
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
} = createSurvivalCatalogConfig({
  contentById,
  contentEntry,
  contentId,
  defineContent,
  tuning,
  hearth,
  survivalRecipeData,
  survivalRecipes,
  COAL_VEIN,
});

// Floor types 1–4 and 7 are walkable. Trees, water and rock are solid.
const world = buildBaseClassicWorld();
const baseWorld = world.map((row) => row.slice());
const survivalCamp = camp;
const well = defineContent("site", "well", { x: 10, y: 13 });
const mode = "survival";
const keys = new Set();

let player;
let enemies = [];
let drops;
let lit;
let phase;
let clock;
let elapsed;
let defeated;
let flash;
let tick = 0;
let last = 0;
let frameDt = 0;
const enemyProjectiles = [];
const enemyAoeZones = [];
const camera = { x: 0, y: 0 };
let muted = false;

const { unlockAudio, sound, setMuted, getContext, getMix } =
  createSurvivalAudio({
    clamp,
    isMuted: () => muted,
  });

let dailyClock = winterDay(1, rates.daySec, rates.nightSec, 0);
let dayTime = 0;
let lighting = dayStages[0];
let hitStop = 0;
let trauma = 0;
let impulseX = 0;
let impulseY = 0;
let attackBuffer = 0;
let interactionBuffered = false;
let footTravel = 0;
let impactRings = [];
let fireClock = 0;
const autoAttackKey = "emberwood-auto-attack";
let autoAttackEnabled = true;
try {
  autoAttackEnabled = localStorage.getItem(autoAttackKey) !== "off";
} catch {}
let shakeEnabled = !(
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
);

const survivalWind = new SurvivalWind();
const survivalJuice = new JuiceBus(
  undefined,
  ({ type, x, y, payload }) => {
    const ember = type === "camp.ember";
    sparks(
      x,
      y - 3,
      payload.color ?? "#bfdfab",
      payload.count ?? 3,
      ember ? "ember" : payload.material === "water" ? "water" : "wood",
    );
  },
  (cue, pitch) => {
    const ctxAudio = getContext();
    if (!muted && ctxAudio?.state === "running") {
      playContextSfx(ctxAudio, getMix(), cue, pitch);
    }
  },
);
const survivalViews = new SurvivalEntityViews(
  survivalJuice,
  () => !shakeEnabled,
);
const campfireToast = createCampfireToastManager($("campfireStory"));

let obstacleVersion = 0;
let elementGrid;
let elementMarks;
let biomeGrid = null;
let survivalBaseTerrain = null;
let seededWorld = null;
const snowTracks = [];
const chunks = new Map();
const removedResources = new Set();
let survivalRoads = new Set();
let survival = null;
let saveTime = 0;
let emberBrazierTime = 0;
let menuReturnPhase = "play";
let discoveryTimer;

function showEncounterToast(message, durationMs) {
  const toast = $("encounterToast");
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(discoveryTimer);
  discoveryTimer = setTimeout(() => {
    toast.hidden = true;
  }, durationMs);
}

const {
  DAY_SECONDS,
  syncDailyClock,
  lightAt,
  updateTime,
  paintNightForecast,
  drawRaidMarker,
  announceWinter,
  beginWinterDay,
} = createTimeAndWeather({
  $,
  ctx,
  rates,
  tuning,
  getState: () => ({
    survival,
    enemies,
    weatherMods,
    dailyClock,
    dayTime,
    muted,
  }),
  setDailyClock: (nextClock) => {
    dailyClock = nextClock;
  },
  setLighting: (nextLight) => {
    lighting = nextLight;
  },
  setMessage: (msg) => setMessage(msg),
  getAudio: () => ({ context: getContext(), mix: getMix() }),
  approaches: () => approaches(),
  inView: (x, y) => inView(x, y),
  inBeaconProtection: () => inBeaconProtection(),
  clearNightThreats: (clearAll) => clearNightThreats(clearAll),
  clearRaidPaths: () => clearRaidPaths(),
  showEncounterToast,
});

function impact(kind, x, y, dx, dy) {
  const presets = {
    strike: [0.056, 0.47, "#ffe1a3"],
    finisher: [0.091, 0.67, "#ffd18e"],
    boss: [0.127, 0.93, "#ffd1e0"],
    hurt: [0.087, 0.72, "#ff8581"],
  };
  const [stop, power, color] = presets[kind];
  hitStop = Math.max(hitStop, stop);
  trauma = Math.min(1, trauma + power);
  impulseX = -dx * power * 4;
  impulseY = -dy * power * 4;
  impactRings.push({ x, y: y - 6, color, age: 0, power });
  shockwave(x, y - 4, power, kind);
  if (kind === "hurt" && player) {
    player.sqx = 1.16;
    player.sqy = 0.84;
  }
}

function shockwave(x, y, power, kind) {
  pushParticles(x, y, power * 0.85, 30 + power * 34);
  shockFoliage(x, y, power, 26 + power * 30);
  const c = kind === "hurt" ? "#ff8581" : "#ffe1a3";
  spawn(
    PT.star,
    x,
    y,
    4,
    0,
    0,
    0,
    0.12,
    "#ffffff",
    c,
    6 + power * 5,
    1,
    0,
    0,
    0,
    1,
  );
}

function effects(dt) {
  trauma = Math.max(0, trauma - 2.9 * dt);
  impulseX *= Math.exp(-dt * 25);
  impulseY *= Math.exp(-dt * 25);
  flash = Math.max(0, flash - dt);
  for (let i = impactRings.length - 1; i >= 0; i--) {
    const ring = impactRings[i];
    ring.age += dt;
    if (ring.age > 0.28) impactRings.splice(i, 1);
  }
  stepParticles(dt);
  ambientTick(dt);
  stepFoliage(dt);
  if (player) {
    if (player.sqx === undefined) {
      player.sqx = 1;
      player.sqy = 1;
      player._act = null;
      player._mov = false;
    }
    if (player.action !== player._act) {
      player._act = player.action;
      if (player.action) {
        player.sqx = 0.9;
        player.sqy = 1.1;
      }
    }
    if (player._mov && !player.moving) {
      player.sqx = 1.07;
      player.sqy = 0.93;
    }
    player._mov = player.moving;
    const ease = 1 - Math.exp(-dt * 16);
    player.sqx += (1 - player.sqx) * ease;
    player.sqy += (1 - player.sqy) * ease;
  }
  if (phase === "play" && dt > 0) pushFoliageByActors(dt);
  if (phase === "play" && survival?.fuel > 0) {
    fireClock += dt * weatherMods.fireDrainMult;
    if (fireClock >= 0.13) {
      fireClock -= 0.13;
      const at = point(camp.x, camp.y);
      if (inView(at.x, at.y)) sparks(at.x, at.y - 3, "#ed995b", 1, "ember");
    }
  }
}

function opaqueTile(x, y) {
  if (!containsTile(x, y)) return true;
  const tile = terrainTile(x, y);
  const id = cellKey(x, y);
  const build = survival?.builds[id];
  return (
    tile === 6 ||
    tile === 9 ||
    build === "wall" ||
    build === "coop" ||
    (build === "gate" && !survival.open[id])
  );
}

const survivalGrid = new LightGrid(SIZE, opaqueTile);
const navigation = new WorldContext({
  tileSize: SIZE,
  opaque: opaqueTile,
  light: survivalGrid,
  get terrain() {
    return elementTerrain;
  },
  get elements() {
    return elementGrid;
  },
  get tuning() {
    return tuning;
  },
  solid: (x, y) =>
    !containsTile(x, y) ||
    solidTerrain(terrainTile(x, y)) ||
    buildingBlocks(x, y) ||
    isPlantSolidAt(plantRegistry, x, y),
});

const elementTerrain = {
  fireproof(x, y) {
    return (
      !containsTile(x, y) ||
      insideCamp(x, y) ||
      featureAt({ x, y }) ||
      Boolean(survival.builds[cellKey(x, y)]) ||
      terrainTile(x, y) === 5
    );
  },
  flammable(x, y) {
    if (!containsTile(x, y)) return false;
    const plant = cultivatedAt(x, y);
    if (plant) {
      return (
        !plant.stump &&
        plant.wateredSec <= 0 &&
        getPlantDef(plant.plantId)?.flammable === true
      );
    }
    const tile = terrainTile(x, y);
    const id =
      tile === 0
        ? "frost_pine"
        : wildPlantAt(x, y) === "berry"
          ? "snow_berry_bush"
          : null;
    return id !== null && getPlantDef(id)?.flammable === true;
  },
  snowy(x, y) {
    return (
      containsTile(x, y) &&
      (seededWorld
        ? seededWorld.getTileMeta(x, y).snowDepth > 0
        : terrainTile(x, y) === 4)
    );
  },
};

function presentElements(events) {
  let steam = 0;
  for (const event of events) {
    elementMarks.apply(event);
    if (event.type === "element.steam" && steam < 4) {
      const particle = toVfxEvent(event);
      if (particle) {
        spawn(
          PT.puff,
          particle.x,
          particle.y,
          1,
          0,
          0,
          9,
          0.55,
          "#cadbd9",
          "#9caeaf",
          1,
          3,
          0,
          1,
        );
        steam++;
      }
    }
  }
}

function igniteBesideTorch(x, y) {
  const events = [];
  for (const [dx, dy] of neighbors) {
    if (elementTerrain.flammable(x + dx, y + dy)) {
      navigation.ignite(x + dx, y + dy, events);
    }
  }
  presentElements(events);
}

function survivalElementStep(dt, freeze = false, sleeping = false) {
  if (!freeze && !elementGrid.size) return;
  const events = [];
  const cell = worldCell(player);
  if (freeze && elementTerrain.snowy(cell.x, cell.y)) {
    navigation.freeze(cell.x, cell.y, events);
  }
  if (!elementGrid.size) return;
  elementGrid.advance(
    dt,
    weatherMods,
    elementTerrain,
    events,
    sleeping
      ? undefined
      : () => {
          const at = (actor) =>
            elementGrid.at(
              Math.floor(actor.x / SIZE),
              Math.floor(actor.y / SIZE),
            );
          tickExposure(
            player,
            survival.age,
            elementalRules.stepSec,
            at(player),
            undefined,
            () => {
              player.hp = Math.max(0, player.hp - 1);
              flash = 0.15;
              renderHud();
              if (!player.hp) finish(false);
            },
          );
          for (const enemy of enemies) {
            if (enemy.hp > 0) {
              tickExposure(
                enemy,
                survival.age,
                elementalRules.stepSec,
                at(enemy),
                enemy._def?.elementResistance,
                () => {
                  enemy.hp = Math.max(0, enemy.hp - 1);
                  if (!enemy.hp && (enemy.raid || enemy.encounterEnemyKey)) {
                    if (enemy.raid) tickRaid();
                    writeSave();
                  }
                },
              );
            }
          }
        },
  );
  presentElements(events);
}

const paintElementRect = (color, x, y, w, h) =>
  rect(`#${color.toString(16).padStart(6, "0")}`, x, y, w, h);
const nightMobPool = new MobPool(32, () => ({}));
let nightSerial = 0;
const spawnView = () => ({
  x: camera.x,
  y: camera.y,
  width: canvas.width,
  height: canvas.height,
});

const { castShadow, postProcess, syncSurvivalLight, applyLighting } =
  createSurvivalLighting({
    canvas,
    ctx,
    DAY_SECONDS,
    survivalGrid,
    getState: () => ({
      survival,
      player,
      weatherMods,
      plantRegistry,
      elementGrid,
      obstacleVersion,
    }),
    getCamera: () => camera,
    getLighting: () => lighting,
    getTick: () => tick,
    lightAt,
    survivalHeatSources: () => survivalHeatSources(),
    spawnView: () => spawnView(),
  });

const {
  spawn,
  sparks,
  pushFoliageByActors,
  windAt,
  pushParticles,
  ambientTick,
  stepParticles,
  drawParticles,
  clearParticles,
} = createSurvivalParticles({
  ctx,
  rect: (color, x, y, w, h) => rect(color, x, y, w, h),
  mode: "survival",
  getState: () => ({ player, enemies, wildlife: getWildlife() }),
  getCamera: () => camera,
  getLighting: () => lighting,
  getTick: () => tick,
  foliageAround: (...args) => foliageAround(...args),
  containsTile: (x, y) => containsTile(x, y),
  biomeAt: (x, y) => biomeAt(x, y),
});

const {
  drawShores,
  wheatStages,
  fenceTexture,
  groundTexture,
  waterTexture,
  tuftSprite,
  flame,
  drawTree,
  stepFoliage,
  foliageAround,
  shockFoliage,
  getFoliage,
  clearFoliage,
  edgeInfo,
  edgeDither,
  clearEdgeCache,
  invalidateEdge,
} = createTerrainSprites({
  ctx,
  getTick: () => tick,
  windAt: (x, y) => windAt(x, y),
  containsTile: (x, y) => containsTile(x, y),
  terrainTile: (x, y) => terrainTile(x, y),
  biomeAt: (x, y) => biomeAt(x, y),
  iceFishingSpotAt: (cell) => iceFishingSpotAt(cell),
});

const {
  containsTile,
  validCell,
  biomeAt,
  groundTile,
  survivalChunk,
  unloadDistantChunks,
  terrainTile,
  isSurvivalNearWater,
  getSurvivalTerrainTag,
  survivalHeatSources,
  invalidateHeatSources,
  resetActiveChunk,
  mainCampCircle,
  updateCampShelter,
} = createWorldMap({
  mode: "survival",
  camp,
  world,
  chunks,
  removedResources,
  getState: () => ({
    survival,
    player,
    seededWorld,
    biomeGrid,
    weatherMods,
    tuning,
  }),
  ecologyBiome: (x, y) => ecologyBiome(x, y),
  campProjectDone: (id) => campProjectDone(id),
  survivalViews,
});

const {
  SAVE_VERSION,
  validWorldId,
  getActiveWorld,
  setActiveWorld,
  worldLabel,
  randomWorldId,
  seedFromText,
  quickItem,
  makeSurvival: saveHelperMakeSurvival,
  writeSave,
  readSave,
  registerWorld,
  openWorldPicker,
} = createSurvivalSave({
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
  getState: () => ({
    survival,
    player,
    enemies,
    fishing: getFishingState().fishing,
    elementGrid,
    weatherState,
    plantRegistry,
    survivalViews,
    critterWork: getCritterWork(),
    phase,
    craftJob: getCraftJob(),
  }),
  setPhase: (nextPhase) => {
    phase = nextPhase;
  },
  setMessage: (msg) => setMessage(msg),
  clearGameplayInput: () => clearGameplayInput(),
});

const {
  itemValue,
  loadout,
  maxHealth,
  combatWeapon,
  renderAdventureQuests,
  interactCommissions,
  discoverLandmark,
  interactLoot,
  equipItem,
  updateGearHud,
  openGear,
  adventureMini,
  addGearActors,
  actionTiles,
} = createAdventureGear({
  $,
  mini,
  defineContent,
  defineContentGroup,
  commissionBoard,
  landmarks,
  getState: () => ({ mode, phase, player, enemies, lit, tick, survival }),
  setPhase: (nextPhase) => {
    phase = nextPhase;
  },
  say: (...args) => say(...args),
  sparks: (...args) => sparks(...args),
  renderHud: () => renderHud(),
  drawMini: () => drawMini(),
  inView: (x, y) => inView(x, y),
  castShadow: (...args) => castShadow(...args),
  shadow: (...args) => shadow(...args),
  sprite: (...args) => sprite(...args),
  rect: (...args) => rect(...args),
  clearAdventureInput: () => {
    keys.clear();
    interactionBuffered = false;
    attackBuffer = 0;
    clearPointer();
  },
});

const {
  stockCanPay,
  stockPay,
  availablePlanCost,
  costLabel,
  unlockProblem,
  campProjectDone,
  campProjectPoint,
  drawCampProject,
  contributeCampProject,
  paintTechTree,
  openTechTree,
  closeTechTree,
  researchTechnology,
  paintPackQuickbar,
  editableQuickSlot,
  assignQuickSlot,
  paintPack,
  openPack,
  beginCraft,
  cancelCraft,
  advanceCraft,
  getCraftJob,
  resetCraftJob,
  getPackQuickSlot,
  setPackQuickSlot,
} = createCampTechAndCraft({
  $,
  camp,
  getWell: () => well,
  getSurvivalCamp: () => survivalCamp,
  stockLabels,
  basicStock,
  provisions,
  recipes,
  technologies,
  technologyBranches,
  wateringCanId,
  iceFishingLoot,
  tuning,
  contentId,
  getState: () => ({
    mode,
    phase,
    survival,
    player,
    weatherMods,
    dailyClock,
    dayTime,
    crossModeUnlocks,
    activeQuickSlot: getActiveQuickSlot(),
  }),
  setPhase: (nextPhase) => {
    phase = nextPhase;
  },
  clearGameplayInput: () => clearGameplayInput(),
  canReachCell: (cell) => canReachCell(cell),
  drawBuildBounce: (id, at, paint) => drawBuildBounce(id, at, paint),
  survivalViews,
  invalidateHeatSources: () => invalidateHeatSources(),
  setMessage: (msg) => setMessage(msg),
  say: (...args) => say(...args),
  survivalHud: () => survivalHud(),
  writeSave: (force) => writeSave(force),
  quickSlotMarkup: (slot, editable) => quickSlotMarkup(slot, editable),
  quickItem: (id) => quickItem(id),
  quickItemCount: (entry) => quickItemCount(entry),
  startAction: (...args) => startAction(...args),
  sound: (...args) => sound(...args),
  sparks: (...args) => sparks(...args),
});

const {
  nearbyStructure,
  inBeaconProtection,
  approaches,
  raidRecoveryPaths,
  clearRaidPaths: clearRaidPathsImpl,
  layRaidIce,
  refreshRaidIce,
  exposeRaider,
  cancelCampRaid,
  tickRaid,
  observeEncounters,
  spawnEncounterEnemies,
  examineSite,
  resetEncounterTracking,
} = createRaidsAndEncounters({
  camp,
  tuning,
  rates,
  nightMobPool,
  enemyAoeZones,
  getState: () => ({
    survival,
    player,
    enemies,
    dailyClock,
    dayTime,
    weatherMods,
    seededWorld,
    plantRegistry,
    elementGrid,
    elementTerrain,
    navigation,
  }),
  setEnemies: (nextEnemies) => {
    enemies = nextEnemies;
  },
  nextNightSerial: () => nightSerial++,
  incrementObstacleVersion: () => {
    obstacleVersion++;
  },
  validCell: (x, y) => validCell(x, y),
  clearAt: (x, y, r) => clearAt(x, y, r),
  worldCell: (actor) => worldCell(actor),
  sameTile: (a, b) => sameTile(a, b),
  presentElements: (events) => presentElements(events),
  spawnView: () => spawnView(),
  syncSurvivalLight: () => syncSurvivalLight(),
  releaseRaidProjectiles: () => releaseRaidProjectiles(),
  announceWinter: (...args) => announceWinter(...args),
  writeSave: (force) => writeSave(force),
  say: (...args) => say(...args),
  showEncounterToast: (msg, ms) => showEncounterToast(msg, ms),
  paintLandmarkControls: () => paintLandmarkControls(),
  dropGroundItems: (at, items) => dropGroundItems(at, items),
  maxHealth: () => maxHealth(),
  renderHud: () => renderHud(),
  finish: (won) => finish(won),
  canReachCell: (cell) => canReachCell(cell),
});
clearRaidPaths = clearRaidPathsImpl;

const {
  iceFishingSpotAt,
  initIceFishing,
  updateCampCritters,
  nearIceFishingSpot,
  fishAt,
  updateIceFishing,
  exchangeFishingFind,
  nightGuests,
  nearNightVisitor,
  paintVisitorOffer,
  feedNightGuest,
  updatePeacefulVisitors,
  resetCampCritters,
  resetVisitorRetry,
  getCampCritters,
  getCritterGiftBubble,
  getCritterWork,
  getFishingState,
} = createCampActivities({
  $,
  camp,
  world,
  removedResources,
  getSurvivalRoads: () => survivalRoads,
  getSurvivalCamp: () => survivalCamp,
  stockLabels,
  iceFishingLoot,
  lore,
  getState: () => ({
    survival,
    player,
    weatherMods,
    plantRegistry,
    dailyClock,
    dayTime,
    obstacleVersion,
    phase,
    craftJob: getCraftJob(),
  }),
  validCell: (x, y) => validCell(x, y),
  clearAt: (x, y, r) => clearAt(x, y, r),
  worldCell: (actor) => worldCell(actor),
  sameTile: (a, b) => sameTile(a, b),
  featureAt: (cell) => featureAt(cell),
  buildingBlocks: (x, y) => buildingBlocks(x, y),
  cultivatedAt: (x, y) => cultivatedAt(x, y),
  ripeCrop: (plot) => ripeCrop(plot),
  clearVisibleCells: () => clearVisibleCells(),
  invalidateHeatSources: () => invalidateHeatSources(),
  dropGroundItems: (at, items) => dropGroundItems(at, items),
  sparks: (...args) => sparks(...args),
  writeSave: (force) => writeSave(force),
  setMessage: (msg) => setMessage(msg),
  actionAt: (...args) => actionAt(...args),
  updatePickupBar: (items) => updatePickupBar(items),
  survivalHud: () => survivalHud(),
  campfireToast,
  survivalViews,
  survivalJuice,
  canReachCell: (cell) => canReachCell(cell),
  costLabel: (cost) => costLabel(cost),
  sound: (...args) => sound(...args),
  paintPack: () => paintPack(),
  heldQuickItem: () => heldQuickItem(),
  clearCombatPath: (from, to, range) => clearCombatPath(from, to, range),
});

const {
  clearCombatPath,
  automaticAttack,
  attack,
  target,
  interact,
  updateEnemyThreats,
  clearNightThreats,
  releaseRaidProjectiles,
  enemyUpdate,
  zoneAt,
  attackable,
  shieldRaised,
  advanceArrows,
  drawArrows,
} = createSurvivalCombat({
  camp,
  altars,
  gate,
  core,
  commissionBoard,
  landmarks,
  actionTiles,
  keys,
  enemyProjectiles,
  enemyAoeZones,
  nightMobPool,
  contentId,
  getState: () => ({
    mode,
    phase,
    player,
    enemies,
    drops,
    lit,
    elapsed,
    survival,
    autoAttackEnabled,
    pointerPress: getPointerPress(),
    craftJob: getCraftJob(),
    hitStop,
    navigation,
  }),
  clearAt: (x, y, r) => clearAt(x, y, r),
  move: (...args) => move(...args),
  startAction: (...args) => startAction(...args),
  sound: (...args) => sound(...args),
  impact: (...args) => impact(...args),
  sparks: (...args) => sparks(...args),
  rect: (...args) => rect(...args),
  renderHud: () => renderHud(),
  setMessage: (msg) => setMessage(msg),
  say: (...args) => say(...args),
  finish: (won) => finish(won),
  healingDrop: (at) => healingDrop(at),
  loadout: () => loadout(),
  combatWeapon: () => combatWeapon(),
  maxHealth: () => maxHealth(),
  renderAdventureQuests: () => renderAdventureQuests(),
  interactCommissions: () => interactCommissions(),
  discoverLandmark: (item) => discoverLandmark(item),
  interactLoot: (item) => interactLoot(item),
  nearIceFishingSpot: () => nearIceFishingSpot(),
  fishAt: (spot) => fishAt(spot),
  nearNightVisitor: () => nearNightVisitor(),
  feedNightGuest: (guest) => feedNightGuest(guest),
  interactCell: () => interactCell(),
  heldTool: () => heldTool(),
  examineSite: (cell, nearby) => examineSite(cell, nearby),
  cultivatedAt: (x, y) => cultivatedAt(x, y),
  actSurvival: (cell, tool) => actSurvival(cell, tool),
  attackToward: (at) => attackToward(at),
  campProjectDone: (id) => campProjectDone(id),
  exposeRaider: (enemy) => exposeRaider(enemy),
  approaches: () => approaches(),
  raidRecoveryPaths: () => raidRecoveryPaths(),
  worldCell: (actor) => worldCell(actor),
  sameTile: (a, b) => sameTile(a, b),
  invalidateHeatSources: () => invalidateHeatSources(),
  writeSave: (force) => writeSave(force),
  dropGroundItems: (at, items) => dropGroundItems(at, items),
  tickRaid: () => tickRaid(),
  biomeAt: (x, y) => biomeAt(x, y),
  presentElements: (events) => presentElements(events),
  onDefeated: () => {
    defeated++;
  },
  setFlash: (value) => {
    flash = value;
  },
  clearAttackBuffer: () => {
    attackBuffer = 0;
  },
});

const {
  wildPlants,
  oreTypes,
  rockArt,
  plantArt,
  cultivatedPlantArt,
  cultivatedPlantStages,
  wildAnimalArt,
  wildSpeciesById,
  cultivatedAt,
  canMatureSurvivalPlant,
  seedNearbyPlants,
  ecologyBiome,
  habitatSummary,
  wildPlantAt,
  veinAt,
  rockMaterial,
  updateWildlife,
  tendWildAnimal,
  harvestResource,
  harvestable,
  dropGroundItems,
  updatePickupBar,
  collectGroundItems,
  getWildlife,
  setWildlife,
  clearWildlifeSector,
  resetEcologyState,
  getDropMotion,
  clearPickupNotices,
} = createEcologyAndWildlife({
  $,
  camp,
  terrainContent,
  stockLabels,
  removedResources,
  tuning,
  defineContentGroup,
  getState: () => ({
    mode,
    player,
    survival,
    enemies,
    seededWorld,
    plantRegistry,
    survivalBaseTerrain,
    survivalRoads,
    tick,
  }),
  incrementObstacleVersion: () => {
    obstacleVersion++;
  },
  validCell: (x, y) => validCell(x, y),
  clearAt: (x, y, r) => clearAt(x, y, r),
  containsTile: (x, y) => containsTile(x, y),
  terrainTile: (x, y) => terrainTile(x, y),
  biomeAt: (x, y) => biomeAt(x, y),
  survivalChunk: (x, y) => survivalChunk(x, y),
  isSurvivalNearWater: (x, y) => isSurvivalNearWater(x, y),
  getSurvivalTerrainTag: (x, y, nearWater) =>
    getSurvivalTerrainTag(x, y, nearWater),
  worldCell: (actor) => worldCell(actor),
  featureAt: (cell) => featureAt(cell),
  cellOverlaps: (entity, at) => cellOverlaps(entity, at),
  clearVisibleCells: () => clearVisibleCells(),
  heldQuickItem: () => heldQuickItem(),
  say: (...args) => say(...args),
  sparks: (...args) => sparks(...args),
  sound: (...args) => sound(...args),
  spawnView: () => spawnView(),
});

const {
  renderHud,
  setMessage,
  resumeFromOverlay,
  togglePause,
  finish,
  heldQuickItem,
  heldTool,
  placementOptions,
  heldMaterial,
  selectQuickSlot,
  quickItemCount,
  quickSlotMarkup,
  closeBlueprintMenu,
  survivalHud,
  paintLandmarkControls,
  drawMini,
  saveLandmarkTarget,
  invalidateMiniLayer,
  setSelectedOre,
  getActiveQuickSlot,
  getChosenPlan,
  setChosenPlan,
  resetHudState,
  clearSurvivalUiCache,
} = createMinimapAndHud({
  $,
  mini,
  camp,
  getWell: () => well,
  altars,
  gate,
  wateringCanId,
  basicStock,
  stockLabels,
  oreTypes,
  plans,
  technologies,
  itemValue,
  DAY_SECONDS,
  getState: () => ({
    mode,
    phase,
    survival,
    player,
    lit,
    defeated,
    elapsed,
    keys,
    seededWorld,
  }),
  setPhase: (nextPhase) => {
    phase = nextPhase;
  },
  clearGameplayInput: () => clearGameplayInput(),
  cancelCraft: () => cancelCraft(),
  clearPointer: () => clearPointer(),
  cancelPointerAction: () => cancelPointerAction(),
  writeSave: (force) => writeSave(force),
  sound: (...args) => sound(...args),
  loadout: () => loadout(),
  maxHealth: () => maxHealth(),
  updateGearHud: () => updateGearHud(),
  renderAdventureQuests: () => renderAdventureQuests(),
  adventureMini: () => adventureMini(),
  paintNightForecast: () => paintNightForecast(),
  worldCell: (actor) => worldCell(actor),
  terrainTile: (x, y) => terrainTile(x, y),
  biomeAt: (x, y) => biomeAt(x, y),
  veinAt: (x, y, tile, biome) => veinAt(x, y, tile, biome),
  ecologyBiome: (x, y) => ecologyBiome(x, y),
  habitatSummary: (biome) => habitatSummary(biome),
  unlockProblem: (tech, meta) => unlockProblem(tech, meta),
  availablePlanCost: (plan, material) => availablePlanCost(plan, material),
  costLabel: (cost) => costLabel(cost),
  stockCanPay: (cost) => stockCanPay(cost),
  quickItem: (id) => quickItem(id),
  getFishingSpots: () => getFishingState().fishingSpots,
});

const {
  canReachCell,
  worldCell,
  canvasTile,
  hoverCell,
  facingCell,
  interactCell,
  clearPointer,
  clearGameplayInput,
  sameTile,
  say,
  buildingBlocks,
  featureAt,
  cellOverlaps,
  checkBuildPlacement,
  tapTerrain,
  tappedTerrainAction,
  attackToward,
  ripeCrop,
  holdPointer,
  actSurvival,
  consumeProvision,
  eat,
  progressAnimal,
  fenceNeighbors,
  cancelPointerAction,
  getPointerPress,
  setPointerPress,
  setMousePosition,
  setPointerSelection,
  consumePointerTool,
  clearPointerCell,
  resetNextWork,
  clearNaturalHits,
  getNaturalHits,
} = createFarmingAndActions({
  $,
  canvas,
  getSurvivalCamp: () => survivalCamp,
  getWell: () => well,
  world,
  removedResources,
  tuning,
  rates,
  contentById,
  henId,
  plotId,
  wheatCropId,
  stockLabels,
  provisions,
  plans,
  recipes,
  wildPlants,
  survivalStockKey,
  DAY_SECONDS,
  getState: () => ({
    mode,
    phase,
    survival,
    player,
    enemies,
    seededWorld,
    plantRegistry,
    weatherState,
    weatherMods,
    dailyClock,
    dayTime,
    tick,
    camera,
    keys,
  }),
  setWeatherMods: (nextMods) => {
    weatherMods = nextMods;
  },
  setDayTime: (nextDayTime) => {
    dayTime = nextDayTime;
  },
  setEmberBrazierTime: (nextTime) => {
    emberBrazierTime = nextTime;
  },
  incrementObstacleVersion: () => {
    obstacleVersion++;
  },
  clearWildlifeSector: () => clearWildlifeSector(),
  clearRaidPaths: () => clearRaidPaths(),
  invalidateHeatSources: () => invalidateHeatSources(),
  invalidateMiniLayer: () => invalidateMiniLayer(),
  clearVisibleCells: () => clearVisibleCells(),
  invalidateEdge: (x, y) => invalidateEdge(x, y),
  containsTile: (x, y) => containsTile(x, y),
  clearAt: (x, y, r) => clearAt(x, y, r),
  terrainTile: (x, y) => terrainTile(x, y),
  biomeAt: (x, y) => biomeAt(x, y),
  groundTile: (x, y) => groundTile(x, y),
  isSurvivalNearWater: (x, y) => isSurvivalNearWater(x, y),
  getSurvivalTerrainTag: (x, y, nearWater) =>
    getSurvivalTerrainTag(x, y, nearWater),
  survivalElementStep: (dt, freeze, sleeping) =>
    survivalElementStep(dt, freeze, sleeping),
  igniteBesideTorch: (x, y) => igniteBesideTorch(x, y),
  updateTime: () => updateTime(),
  beginWinterDay: () => beginWinterDay(),
  renderHud: () => renderHud(),
  survivalHud: () => survivalHud(),
  paintPack: () => paintPack(),
  writeSave: (force) => writeSave(force),
  setMessage: (msg) => setMessage(msg),
  sound: (...args) => sound(...args),
  sparks: (...args) => sparks(...args),
  impact: (...args) => impact(...args),
  actionAt: (...args) => actionAt(...args),
  openTechTree: () => openTechTree(),
  beginCraft: (id) => beginCraft(id),
  stockCanPay: (cost) => stockCanPay(cost),
  stockPay: (cost) => stockPay(cost),
  availablePlanCost: (plan, material) => availablePlanCost(plan, material),
  unlockProblem: (tech, meta) => unlockProblem(tech, meta),
  campProjectDone: (id) => campProjectDone(id),
  survivalViews,
  iceFishingSpotAt: (cell) => iceFishingSpotAt(cell),
  fishAt: (spot) => fishAt(spot),
  layRaidIce: (cell) => layRaidIce(cell),
  nightGuests: () => nightGuests(),
  feedNightGuest: (guest) => feedNightGuest(guest),
  examineSite: (cell, nearby) => examineSite(cell, nearby),
  attack: (dx, dy) => attack(dx, dy),
  attackable: (enemy) => attackable(enemy),
  cultivatedAt: (x, y) => cultivatedAt(x, y),
  canMatureSurvivalPlant: (plant) => canMatureSurvivalPlant(plant),
  wildPlantAt: (x, y, tile, biome) => wildPlantAt(x, y, tile, biome),
  rockMaterial: (x, y, tile, biome) => rockMaterial(x, y, tile, biome),
  oreTypes,
  rockArt,
  harvestResource: (type) => harvestResource(type),
  harvestable: (type) => harvestable(type),
  dropGroundItems: (at, items) => dropGroundItems(at, items),
  collectGroundItems: (targetId) => collectGroundItems(targetId),
  updatePickupBar: (receipts) => updatePickupBar(receipts),
  tendWildAnimal: (animal) => tendWildAnimal(animal),
  getWildlife: () => getWildlife(),
  getCraftJob: () => getCraftJob(),
  getChosenPlan: () => getChosenPlan(),
  heldQuickItem: () => heldQuickItem(),
  heldTool: () => heldTool(),
  heldMaterial: () => heldMaterial(),
  clearAttackBuffer: () => {
    attackBuffer = 0;
  },
});

const {
  rect,
  sprite,
  shadow,
  startAction,
  actionAt,
  drawBuildBounce,
  inView,
  clearVisibleCells,
  draw,
  resetCamera,
} = createSurvivalRenderer({
  ctx,
  canvas,
  camp,
  getWell: () => well,
  altars,
  gate,
  core,
  enemyProjectiles,
  enemyAoeZones,
  tuning,
  contentId,
  paintElementRect,
  survivalViews,
  weatherRenderer,
  rainArt,
  wildPlants,
  oreTypes,
  rockArt,
  plantArt,
  cultivatedPlantArt,
  cultivatedPlantStages,
  wildAnimalArt,
  wildSpeciesById,
  getState: () => ({
    mode,
    phase,
    survival,
    player,
    enemies,
    drops,
    lit,
    camera,
    tick,
    clock,
    flash,
    frameDt,
    trauma,
    impulseX,
    impulseY,
    impactRings,
    shakeEnabled,
    snowTracks,
    weatherMods,
    seededWorld,
    plantRegistry,
    elementMarks,
    henId,
  }),
  unloadDistantChunks: () => unloadDistantChunks(),
  containsTile: (x, y) => containsTile(x, y),
  terrainTile: (x, y) => terrainTile(x, y),
  biomeAt: (x, y) => biomeAt(x, y),
  spawnView: () => spawnView(),
  drawRaidMarker: () => drawRaidMarker(),
  applyLighting: () => applyLighting(),
  postProcess: () => postProcess(),
  drawParticles: (glow) => drawParticles(glow),
  castShadow: (...args) => castShadow(...args),
  campProjectDone: (id) => campProjectDone(id),
  campProjectPoint: (id) => campProjectPoint(id),
  drawCampProject: (id, paint) => drawCampProject(id, paint),
  fenceNeighbors: (tx, ty, useCache) => fenceNeighbors(tx, ty, useCache),
  getTerrainHelpers: () => ({
    drawShores,
    wheatStages,
    fenceTexture,
    groundTexture,
    waterTexture,
    tuftSprite,
    flame,
    drawTree,
    getFoliage,
    edgeInfo,
    edgeDither,
  }),
  windAt: (x, y) => windAt(x, y),
  iceFishingSpotAt: (cell) => iceFishingSpotAt(cell),
  rockMaterial: (x, y, tile, biome) => rockMaterial(x, y, tile, biome),
  wildPlantAt: (x, y, tile, biome) => wildPlantAt(x, y, tile, biome),
  veinAt: (x, y, tile, biome) => veinAt(x, y, tile, biome),
  cultivatedAt: (x, y) => cultivatedAt(x, y),
  harvestResource: (type) => harvestResource(type),
  harvestable: (type) => harvestable(type),
  canReachCell: (cell) => canReachCell(cell),
  hoverCell: () => hoverCell(),
  facingCell: () => facingCell(),
  canvasTile: (x, y) => canvasTile(x, y),
  heldQuickItem: () => heldQuickItem(),
  heldTool: () => heldTool(),
  heldMaterial: () => heldMaterial(),
  getChosenPlan: () => getChosenPlan(),
  checkBuildPlacement: (cell, type, material) =>
    checkBuildPlacement(cell, type, material),
  loadout: () => loadout(),
  combatWeapon: () => combatWeapon(),
  target: () => target(),
  shieldRaised: (enemy) => shieldRaised(enemy),
  drawArrows: () => drawArrows(),
  addGearActors: (actors) => addGearActors(actors),
  drawMini: () => drawMini(),
  resetMiniClock: () => {
    clock = 0;
  },
  nightGuests: () => nightGuests(),
  getCampCritters: () => getCampCritters(),
  getCritterWork: () => getCritterWork(),
  getCritterGiftBubble: () => getCritterGiftBubble(),
  getFishingState: () => getFishingState(),
  getCraftJob: () => getCraftJob(),
  getNaturalHits: () => getNaturalHits(),
  getDropMotion: () => getDropMotion(),
  getWildlife: () => getWildlife(),
  getPointerPress: () => getPointerPress(),
});

const healingPickupId = contentId("pickup", "heal");
function healingDrop(at) {
  return { x: at.x, y: at.y, contentId: healingPickupId, taken: false };
}

function newRun() {
  player = {
    ...point(camp.x, camp.y),
    contentId: contentId("creature", "hero"),
    hp: MAX_HP,
    dx: 1,
    dy: 0,
    cooldown: 0,
    hurt: 0,
    moving: false,
    walk: 0,
    action: null,
  };
  resetCraftJob();
  clearPointer();
  resetNextWork();
  clearPickupNotices();
  clearNightThreats();
  drops = [];
  emberBrazierTime = 0;
  lit = new Set();
  clearParticles();
  resetCamera();
  clearFoliage();
  clock = 0;
  elapsed = 0;
  defeated = 0;
  flash = 0;
  dayTime = 0;
  hitStop = 0;
  trauma = 0;
  impulseX = 0;
  impulseY = 0;
  attackBuffer = 0;
  interactionBuffered = false;
  footTravel = 0;
  impactRings = [];
  fireClock = 0;
  updateTime();
  renderHud();
}

function start() {
  $("survivalStart").hidden = true;
  newRun();
  resumeFromOverlay();
}

function tileAt(x, y) {
  return terrainTile(Math.floor(x / SIZE), Math.floor(y / SIZE));
}

function clearAt(x, y, r = 4) {
  for (const [ox, oy] of [
    [-r, -r],
    [-r, r],
    [r, -r],
    [r, r],
  ]) {
    const px = x + ox;
    const py = y + oy;
    const tile = tileAt(px, py);
    if (
      solidTerrain(tile) ||
      (mode === "adventure" &&
        lit.size < 3 &&
        Math.floor(px / SIZE) === 35 &&
        [15, 16, 17].includes(Math.floor(py / SIZE))) ||
      (mode === "survival" &&
        (buildingBlocks(Math.floor(px / SIZE), Math.floor(py / SIZE)) ||
          isPlantSolidAt(
            plantRegistry,
            Math.floor(px / SIZE),
            Math.floor(py / SIZE),
          )))
    ) {
      return false;
    }
  }
  return true;
}

function move(entity, dx, dy, r) {
  let stepX = dx;
  let stepY = dy;
  if (entity.thermal && survival) {
    const mult = chillSpeed(entity, survival.age);
    stepX *= mult;
    stepY *= mult;
  }
  if (clearAt(entity.x + stepX, entity.y, r)) entity.x += stepX;
  if (clearAt(entity.x, entity.y + stepY, r)) entity.y += stepY;
}

function update(dt) {
  elapsed += dt;
  player.hurt = Math.max(0, player.hurt - dt);
  player.cooldown = Math.max(0, player.cooldown - dt);
  if (player.action) {
    player.action.elapsed += dt;
    if (player.action.elapsed >= player.action.duration) player.action = null;
  }
  attackBuffer = Math.max(0, attackBuffer - dt);
  const crafting = Boolean(getCraftJob());
  if (crafting) advanceCraft(dt);
  let x =
    Number(keys.has("d") || keys.has("arrowright")) -
    Number(keys.has("a") || keys.has("arrowleft"));
  let y =
    Number(keys.has("s") || keys.has("arrowdown")) -
    Number(keys.has("w") || keys.has("arrowup"));
  const len = Math.hypot(x, y);
  player.moving = false;
  player.campSpeed = 0;
  if (len && !crafting) {
    x /= len;
    y /= len;
    player.dx = x;
    player.dy = y;
    const previousX = player.x;
    const previousY = player.y;
    const baseSpeed =
      loadout()?.stats?.move ??
      (survival?.stock.trailBoots > 0 ? 91 * 1.12 : 91);
    const surface = seededWorld?.getTileMeta(
      Math.floor(player.x / SIZE),
      Math.floor(player.y / SIZE),
    );
    const walk = surface?.walkSpeedMultiplier ?? 1;
    const speed =
      baseSpeed *
      weatherMods.moveSpeedMult *
      (elementGrid?.size
        ? elementGrid.speed(
            Math.floor(player.x / SIZE),
            Math.floor(player.y / SIZE),
            walk,
            surface?.snowDepth ?? 0,
          )
        : walk);
    const comfort = survival
      ? winterMovementMultiplier(survival, survival.cozyMode, keys.has("shift"))
      : 1;
    move(player, x * speed * comfort * dt, y * speed * comfort * dt, 4);
    const travel = Math.hypot(player.x - previousX, player.y - previousY);
    player.campSpeed = dt > 0 ? travel / dt : 0;
    player.moving = travel > 0.001;
    player.walk = (player.walk + travel) % 40;
    footTravel += travel;
    if (footTravel >= 20) {
      footTravel -= 20;
      const type = tileAt(player.x, player.y);
      sound(
        type === 3 || type === 7 ? "stone" : type === 4 ? "frost" : "grass",
      );
      if (
        surface &&
        supportsSnowFootprint(surface) &&
        !(
          elementGrid?.at(
            Math.floor(player.x / SIZE),
            Math.floor(player.y / SIZE),
          )?.meltedSnow > 0.8
        )
      ) {
        const side = player.walk < 20 ? 2 : -2;
        snowTracks.push({
          x: player.x - y * side,
          y: player.y + x * side + 3,
          born: tick,
        });
        if (snowTracks.length > 24) snowTracks.shift();
      } else if (type === 4) {
        spawn(
          PT.ripple,
          player.x,
          player.y + 3,
          0,
          0,
          0,
          0,
          0.75,
          "#d8f6f8",
          "#4f8ea6",
          1,
          9,
          0,
          0,
        );
        spawn(
          PT.ripple,
          player.x,
          player.y + 3,
          0,
          0,
          0,
          0,
          0.55,
          "#bfe9ee",
          "#4f8ea6",
          1,
          5,
          0,
          0,
        );
        sparks(player.x, player.y + 2, "#9ce8ff", 2, "water", -x, -y);
      } else {
        sparks(
          player.x,
          player.y + 2,
          type === 3 || type === 7 ? "#958372" : "#91a47a",
          3,
          "dust",
          -x,
          -y,
        );
      }
    }
  }
  if (interactionBuffered) {
    interactionBuffered = false;
    const pendingTool = consumePointerTool();
    if (!crafting) {
      if (mode === "survival" && pendingTool) {
        tapTerrain(interactCell(), pendingTool);
      } else {
        interact();
      }
    } else {
      clearPointerCell();
    }
    if (phase !== "play") return;
  }
  if (!crafting && !hitStop) {
    if (getPointerPress()) holdPointer();
    if (!hitStop) {
      if (keys.has(" ") || attackBuffer > 0) attack();
      else automaticAttack();
    }
  }
  if (survival) seedNearbyPlants();
  if (!hitStop) advanceArrows(dt);
  if (survival && !hitStop && enemies.length) {
    syncSurvivalLight();
    navigation.prepare(player, obstacleVersion);
    navigation.clearCrowd();
    for (const enemy of enemies) if (enemy.hp > 0) navigation.addActor(enemy);
  }
  if (!hitStop) {
    for (const enemy of enemies) {
      enemyUpdate(enemy, dt);
      if (phase !== "play" || hitStop > 0) return;
    }
  }
  updateEnemyThreats(dt);
  if (phase !== "play") return;
  for (const drop of drops) {
    if (!drop.taken && player.hp < maxHealth() && distance(player, drop) < 10) {
      drop.taken = true;
      player.hp = Math.min(maxHealth(), player.hp + 1);
      renderHud();
      sound("heal");
      sparks(drop.x, drop.y, "#ffa3a8", 7);
    }
  }
  if (mode === "survival") updateSurvival(dt);
  const zone = zoneAt();
  if ($("zone").textContent !== zone) $("zone").textContent = zone;
}

function resetTerrain(savedHero) {
  obstacleVersion++;
  rainArt.clear();
  resetEncounterTracking();
  clearTimeout(discoveryTimer);
  $("encounterToast").hidden = true;
  seededWorld =
    survival.seed !== null && [2, 3].includes(survival.generationVersion)
      ? createSurvivalWorld(
          survival.seed,
          survival.generationDensity ?? tuning.resourceDensity,
          survival.generationVersion === 3,
        )
      : null;
  snowTracks.length = 0;
  biomeGrid = null;
  survivalBaseTerrain = null;
  chunks.clear();
  removedResources.clear();
  resetActiveChunk();
  clearRaidPaths();
  resetEcologyState();
  survivalRoads.clear();
  invalidateHeatSources();
  clearEdgeCache();
  invalidateMiniLayer();
  clearVisibleCells();
  resetCampCritters(survival.critterWorkClock);
  campfireToast.clear();
  resetVisitorRetry();
  $("visitorOffer").hidden = true;
  if (survival.seed !== null) {
    const generated = seededWorld
      ? generateCoreSurvivalTerrain(
          survival.seed,
          tuning.resourceDensity,
          seededWorld,
        )
      : generateLegacyTerrain(survival.seed, tuning.resourceDensity);
    for (const [y, row] of generated.tiles.entries()) world[y] = row;
    biomeGrid = generated.regions;
    survivalRoads = generated.trail;
  } else {
    applyClassicSurvivalTerrain(world, baseWorld);
  }
  // The four passages connect old save coordinates to the streamed terrain.
  if (!seededWorld) carveCampPassages(world, groundTile, camp);
  survivalBaseTerrain = world.map((row) => row.slice());
  for (const id of survival.removed) {
    const [x, y] = cellCoordinates(id);
    removedResources.add(String(id));
    obstacleVersion++;
    if (inOriginalMap(x, y)) world[y][x] = groundTile(x, y);
  }
  initIceFishing(savedHero);
}

function changeMode(
  next,
  worldId = getActiveWorld(),
  preset = SURVIVAL_PRESETS.standard,
) {
  if (next !== mode) return;
  breadcrumb("Load Survival world");
  if (survival) writeSave();
  survivalViews.reset();
  resetHudState();
  clearNaturalHits();
  setActiveWorld(worldId);
  const saved = readSave();
  if (!saved && getActiveWorld() === "classic") setActiveWorld(randomWorldId());
  survival = saved?.survival ?? makeDefaultSurvival(preset);
  elementGrid = ElementGrid.restore(
    survival.elements,
    SIZE,
    survival.seed ?? 0,
  );
  elementMarks = new ElementMarks();
  const restored = [];
  elementGrid.replay(restored);
  presentElements(restored);
  if (player) Reflect.deleteProperty(player, "thermal");
  weatherState = deserializeWeather(survival.weather, survival.seed ?? 0);
  weatherMods = getWeatherModifiers(weatherState);
  syncDailyClock();
  survival.fuel = Number.isFinite(survival.fuel)
    ? clamp(survival.fuel, 0, hearth.capacity)
    : hearth.initialFuel;
  if (survival.warmUntil === undefined || survival.warmUntil === null) {
    survival.warmUntil = 0;
  }
  const raidFrequency =
    rates.clearNightWaveSize > 0 ? tuning.spawnFrequency : 0;
  if (
    !survival.raid ||
    (!survival.raid.day && raidFrequency > 0) ||
    (!raidFrequency && survival.raid.stage === "waiting")
  ) {
    survival.raid = scheduleRaid(
      survival.seed,
      dailyClock.day === 1 ? 0 : dailyClock.day,
      raidFrequency,
    );
    if (survival.raid.day === dailyClock.day) {
      const f = raidForecast(
        survival.seed,
        dailyClock,
        survival.age % DAY_SECONDS,
        survival.raid,
      );
      if (f.seconds < f.lead) {
        survival.raid = scheduleRaid(
          survival.seed,
          dailyClock.day,
          raidFrequency,
        );
      }
    }
  }
  plantRegistry = deserializePlants(survival.plants);
  resetTerrain(saved?.hero);
  start();
  Object.assign(player, saved?.hero ?? point(5, 16));
  if (player.hp < 1 || !clearAt(player.x, player.y)) {
    Object.assign(player, point(5, 16));
    player.hp = MAX_HP;
  }
  for (const site of seededWorld?.encounters ?? []) {
    if (survival.encounterProgress.spent.includes(site.id)) {
      spawnEncounterEnemies(site, survival.encounterEnemies ?? {});
    }
  }
  seedNearbyPlants();
  updateWildlife();
  dayTime = survival.age % DAY_SECONDS;
  updateCampShelter(0, winterPhase(dailyClock, dayTime) === "night");
  $("weatherLabel").textContent = weatherMods.name;
  $("weatherLabel").hidden = false;
  setMessage(
    saved
      ? `Loaded ${worldLabel(getActiveWorld())}.`
      : "Hold left-click to gather and right-click to till. Press T at the campfire to add fuel or build defenses.",
  );
  if (survival.peacefulNight && survival.raid.stage === "active") {
    cancelCampRaid();
  }
  if (survival.raid.stage === "active") {
    for (const savedRaider of survival.raiders ?? []) {
      const mob = createSurvivalSeedEnemy(
        savedRaider.id,
        savedRaider.x,
        savedRaider.y,
        nightSerial++,
      );
      Object.assign(mob, {
        raid: true,
        persistent: true,
        hp: savedRaider.hp,
        stakeAt: savedRaider.stakeAt,
        raidApproachReached: savedRaider.raidApproachReached,
      });
      enemies.push(mob);
    }
  }
  $("worldSeed").textContent = worldLabel(getActiveWorld());
  registerWorld();
  writeSave();
  saveTime = 0;
  clearSurvivalUiCache();
  for (const id of [
    "survivalPanel",
    "quickbar",
    "mapCoordinates",
    "oreFilterLabel",
    "biomeLegend",
    "mapLandmarks",
    "survivalKeys",
  ]) {
    $(id).hidden = false;
  }
  $("biomeLegend").innerHTML = biomes
    .map((b) => `<span><i style="background:${b.map}"></i>${b.name}</span>`)
    .join("");
  $("ecologyEntries").innerHTML = biomes
    .map((b) => `<dt>${b.name}</dt><dd>${habitatSummary(b)}</dd>`)
    .join("");
  $("gameMode").textContent = "Survival";
  updateTime();
  renderHud();
  survivalHud();
  paintLandmarkControls();
  drawMini();
}

function makeDefaultSurvival(preset) {
  return saveHelperMakeSurvival(Number(getActiveWorld()), preset);
}

function modeMenu() {
  menuReturnPhase = phase;
  cancelCraft();
  writeSave();
  phase = "menu";
  clearGameplayInput();
  $("pause").disabled = true;
  const overlayTitle = $("overlayTitle");
  void overlayTitle;
  $("eyebrow").textContent = "EMBERWOOD";
  $("overlayTitle").textContent = "Switch modes";
  $("overlayText").textContent =
    "Go to adventure mode or continue operating the current camp.";
  $("primary").textContent = "Adventure Mode";
  $("overlay").hidden = false;
  $("survivalStart").hidden = false;
  $("survivalStart").focus();
}

function continueSurvival() {
  if (phase !== "menu") return;
  if (menuReturnPhase === "lost") {
    finish(false);
    return;
  }
  resumeFromOverlay();
  $("modeMenu").focus();
}

function refreshCrossModeUnlocks() {
  crossModeUnlocks = readCrossModeUnlocks();
  if (!survival) return;
  clearSurvivalUiCache();
  survivalHud();
  if (phase === "pack") paintPack();
}

function updateSurvival(dt) {
  observeEncounters();
  if (phase !== "play") return;
  const previous = survival.age % DAY_SECONDS;
  const lastSecond = Math.floor(survival.age);
  survival.age += dt;
  if (Math.floor(survival.age) !== lastSecond) {
    const radius = spawnRadii(tuning, SIZE, spawnView()).despawn;
    enemies = enemies.filter((e) => {
      if (e.hp > 0 && !shouldDespawn(e, player, radius)) return true;
      nightMobPool.release(e);
      return false;
    });
    setWildlife(getWildlife().filter((a) => !shouldDespawn(a, player, radius)));
  }
  const weatherEvent = tickWeather(
    weatherState,
    dt,
    Math.floor(survival.age / DAY_SECONDS) + 1,
  );
  weatherMods = getWeatherModifiers(weatherState);
  const newSecond = lastSecond !== Math.floor(survival.age);
  if (
    newSecond &&
    dailyClock.day === Math.floor(survival.age / DAY_SECONDS) + 1
  ) {
    refreshRaidIce();
  }
  survivalElementStep(dt, newSecond && weatherMods.weatherId === "blizzard");
  if (phase !== "play") return;
  if (weatherEvent) $("weatherLabel").textContent = weatherEvent.name;
  tickPlants(
    plantRegistry,
    dt,
    weatherMods,
    survivalHeatSources(),
    SIZE,
    canMatureSurvivalPlant,
  );
  updateWildlife();
  dayTime = survival.age % DAY_SECONDS;
  if (dailyClock.day !== Math.floor(survival.age / DAY_SECONDS) + 1) {
    const reward = beginWinterDay();
    announceWinter(
      reward ||
        (survival.peacefulNight
          ? "Dawn. The night visitors have gone home."
          : "Dawn is here, Nightwalkers return to the woods."),
    );
    writeSave();
  }
  const night = winterPhase(dailyClock, dayTime) === "night";
  if (previous < dailyClock.duskStart && dayTime >= dailyClock.duskStart) {
    announceWinter(
      "And the sky is darkening, and the day is returning to the camp to fill the wood.",
      "dusk",
    );
  }
  const wasLit = survival.fuel > 0;
  tickHearth(
    survival,
    dt,
    weatherMods.fireDrainMult,
    tuning.fuelConsumptionMultiplier,
    night,
  );
  if (wasLit !== survival.fuel > 0) invalidateHeatSources();
  updateCampShelter(dt, night);
  updateCampCritters(dt);
  updateTime();
  tickRaid();
  if (weatherEvent)
    say(`The weather turns into something: ${weatherEvent.name}`);
  let coldRate = 0;
  if (
    (night || weatherMods.blizzard) &&
    survival.warmUntil <= survival.age &&
    !survivalHeatSources().some(
      (source) => distance(player, source) <= source.radius,
    )
  ) {
    const cold =
      (night ? winter.exposedNightHunger : 0) +
      (weatherMods.blizzard
        ? survival.cozyMode
          ? Math.max(0.45, tuning.coldHungerPerSecond)
          : tuning.coldHungerPerSecond
        : 0);
    coldRate =
      cold *
      dailyClock.cold *
      (elementGrid.at(Math.floor(player.x / SIZE), Math.floor(player.y / SIZE))
        ?.scorched
        ? 0.65
        : 1);
  }
  const fire = mainCampCircle();
  const wasShivering = survival.shivering;
  const starving = tickWinterNeeds(survival, dt, {
    cozyMode: survival.cozyMode,
    foodRate: player.moving ? rates.movingHungerPerSec : rates.idleHungerPerSec,
    coldRate,
    atHearth: insideFireCircle(player, fire),
  });
  if (survival.cozyMode && wasShivering !== survival.shivering) {
    setMessage(
      survival.shivering
        ? "You're shivering. Find a lit campfire or something hot."
        : "The warmth has stopped the shivering.",
    );
    writeSave();
  }
  if (starving && player.hurt === 0) {
    player.hp--;
    player.hurt = 3;
    flash = 0.22;
    renderHud();
    sound("hurt");
    if (player.hp <= 0) {
      finish(false);
      return;
    }
  }
  if (night && player.hp < maxHealth() && nearbyStructure("emberBrazier", 4)) {
    emberBrazierTime += dt;
    if (emberBrazierTime >= 8) {
      emberBrazierTime -= 8;
      player.hp = Math.min(maxHealth(), player.hp + 1);
      renderHud();
      say(
        "The warmth of the flame-throwing altar restored one point of life.",
        "heal",
      );
      sparks(player.x, player.y - 4, "#ffd394", 8, "ember");
    }
  } else emberBrazierTime = 0;
  for (const plot of Object.values(survival.plots)) {
    if (weatherMods.autoWater) plot.water = Math.max(plot.water, 12);
    if (!plot.crop || plot.growth >= 24) continue;
    if (!night && plot.water > 0) {
      plot.growth = Math.min(
        24,
        plot.growth + dt * 1.32 * weatherMods.plantGrowthMult,
      );
    }
    if (!weatherMods.autoWater) {
      plot.water = Math.max(0, plot.water - dt * (night ? 0.28 : 1));
    }
  }
  for (const [i, a] of survival.animals.entries()) {
    progressAnimal(a, dt);
    if (
      Math.abs(a.x - player.x) > CHUNK_SIZE * SIZE * CHUNK_RADIUS ||
      Math.abs(a.y - player.y) > CHUNK_SIZE * SIZE * CHUNK_RADIUS
    ) {
      continue;
    }
    const cycle = survival.age * 0.6 + i * 2.2;
    const anchor = a.roost ?? a.home;
    const aim = {
      x: anchor.x + Math.cos(cycle) * 10,
      y: anchor.y + Math.sin(cycle) * 10,
    };
    const len = distance(a, aim);
    if (len > 1) {
      move(
        a,
        ((aim.x - a.x) / len) * 7 * dt,
        ((aim.y - a.y) / len) * 7 * dt,
        3,
      );
    }
  }
  const autoRefill =
    survival.stock.water < WATER_CAPACITY &&
    heldTool() === "water" &&
    campProjectDone("wellhead") &&
    distance(player, point(well.x, well.y)) <=
      campProjectEffects.wellAutoRefillTiles * SIZE;
  if (autoRefill) {
    survival.stock.water = WATER_CAPACITY;
    sound("heal");
  }
  updatePeacefulVisitors(night, fire);
  updateIceFishing(dt);
  const story = tickCampfireEvent(survival.campfireStory, dt, {
    seed: survival.seed ?? 0,
    age: survival.age,
    player,
    fire,
    night,
    still: !player.moving && !player.action && !getCraftJob(),
    safe:
      player.hp > 0 &&
      player.hurt <= 0 &&
      survival.raid.stage !== "active" &&
      !enemies.some((e) => e.hp > 0 && distance(e, player) < 6 * SIZE) &&
      !enemyProjectiles.some((e) => distance(e, player) < 3 * SIZE) &&
      !enemyAoeZones.some((e) => distance(e, player) <= e.radius),
  });
  if (story) {
    campfireToast.show(story.text, story.speaker);
    writeSave();
  }
  saveTime += dt;
  if (collectGroundItems() || autoRefill || saveTime >= 5) {
    saveTime = 0;
    writeSave();
  }
  survivalHud();
}

function respawnSurvival() {
  Object.assign(player, point(5, 16));
  player.hp = MAX_HP;
  player.hurt = 0;
  Object.assign(survival, readWinterNeeds({}));
  survival.hunger = 72;
  survival.stock.wood = Math.ceil(survival.stock.wood * 0.75);
  if (survival.raid.stage === "active") survival.raid.stage = "expired";
  clearNightThreats(true);
  emberBrazierTime = 0;
  phase = "play";
  $("overlay").hidden = true;
  $("pause").disabled = false;
  keys.clear();
  updateCampShelter(0, winterPhase(dailyClock, dayTime) === "night", false);
  renderHud();
  writeSave();
  setMessage(
    "The camp woke up. The fields and buildings were still in place and some of the wood was lost.",
  );
}

function frame(now) {
  const dt = last ? Math.min(0.035, (now - last) / 1000) : 0;
  last = now;
  clock += dt;
  frameDt = dt;
  if (
    phase !== "paused" &&
    phase !== "gear" &&
    phase !== "pack" &&
    phase !== "worlds" &&
    phase !== "tech"
  ) {
    tick += dt;
  }
  if (phase === "play") {
    effects(dt);
    if (mode === "adventure") {
      dayTime = (dayTime + dt) % DAY_SECONDS;
      updateTime();
    }
    const frozen = hitStop;
    hitStop = Math.max(0, frozen - dt);
    if (dt > frozen) update(dt - frozen);
  } else if (phase === "pack") {
    if (getCraftJob() && $("packDialog").open) advanceCraft(dt);
  } else if (
    phase !== "paused" &&
    phase !== "gear" &&
    phase !== "worlds" &&
    phase !== "tech"
  ) {
    effects(dt);
  }
  if (phase === "play" || phase === "tech") {
    survivalViews.step(dt * 1000, phase === "play");
  }
  const wind =
    survival && phase === "play" && !muted
      ? shelterWindLevel(weatherMods.windX, survivalViews.shelterStrength)
      : 0;
  survivalWind.sync(getContext(), getMix(), wind);
  draw();
  requestAnimationFrame(frame);
}

bindSurvivalInputs({
  $,
  canvas,
  getSurvivalCamp: () => survivalCamp,
  keys,
  autoAttackKey,
  terrainContent,
  oreTypes,
  getState: () => ({
    mode,
    phase,
    survival,
    player,
    muted,
    autoAttackEnabled,
    shakeEnabled,
    tick,
  }),
  setPhase: (nextPhase) => {
    phase = nextPhase;
  },
  setMuted: (nextMuted) => {
    muted = nextMuted;
    setMuted(nextMuted);
  },
  setAutoAttackEnabled: (next) => {
    autoAttackEnabled = next;
  },
  setShakeEnabled: (next) => {
    shakeEnabled = next;
  },
  setAttackBuffer: (val) => {
    attackBuffer = val;
  },
  setInteractionBuffered: (val) => {
    interactionBuffered = val;
  },
  clearDiscoveryTimer: () => clearTimeout(discoveryTimer),
  continueSurvival: () => continueSurvival(),
  togglePause: () => togglePause(),
  respawnSurvival: () => respawnSurvival(),
  modeMenu: () => modeMenu(),
  openTechTree: () => openTechTree(),
  closeTechTree: () => closeTechTree(),
  paintTechTree: () => paintTechTree(),
  researchTechnology: (key) => researchTechnology(key),
  contributeCampProject: (id) => contributeCampProject(id),
  openGear: () => openGear(),
  equipItem: (id) => equipItem(id),
  openPack: () => openPack(),
  beginCraft: (id) => beginCraft(id),
  cancelCraft: () => cancelCraft(),
  consumeProvision: (id) => consumeProvision(id),
  exchangeFishingFind: (id) => exchangeFishingFind(id),
  selectQuickSlot: (slot) => selectQuickSlot(slot),
  placementOptions: (material) => placementOptions(material),
  heldMaterial: () => heldMaterial(),
  heldTool: () => heldTool(),
  cancelPointerAction: () => cancelPointerAction(),
  setChosenPlan: (plan) => setChosenPlan(plan),
  closeBlueprintMenu: () => closeBlueprintMenu(),
  editableQuickSlot: (index) => editableQuickSlot(index),
  getPackQuickSlot: () => getPackQuickSlot(),
  setPackQuickSlot: (index) => setPackQuickSlot(index),
  paintPackQuickbar: () => paintPackQuickbar(),
  assignQuickSlot: (index, id) => assignQuickSlot(index, id),
  eat: () => eat(),
  writeSave: (force) => writeSave(force),
  survivalHud: () => survivalHud(),
  invalidateHeatSources: () => invalidateHeatSources(),
  invalidateMiniLayer: () => invalidateMiniLayer(),
  setSelectedOre: (ore) => setSelectedOre(ore),
  drawMini: () => drawMini(),
  paintNightForecast: () => paintNightForecast(),
  paintVisitorOffer: () => paintVisitorOffer(),
  cancelCampRaid: () => cancelCampRaid(),
  nearIceFishingSpot: () => nearIceFishingSpot(),
  fishAt: (spot) => fishAt(spot),
  nearNightVisitor: () => nearNightVisitor(),
  feedNightGuest: (guest) => feedNightGuest(guest),
  openWorldPicker: () => openWorldPicker(),
  validWorldId: (id) => validWorldId(id),
  changeMode: (next, worldId, preset) => changeMode(next, worldId, preset),
  seedFromText: (text) => seedFromText(text),
  worldCell: (actor) => worldCell(actor),
  saveLandmarkTarget: (id) => saveLandmarkTarget(id),
  paintLandmarkControls: () => paintLandmarkControls(),
  clearGameplayInput: () => clearGameplayInput(),
  canvasTile: (x, y) => canvasTile(x, y),
  tappedTerrainAction: (press, cell) => tappedTerrainAction(press, cell),
  getCraftJob: () => getCraftJob(),
  getPointerPress: () => getPointerPress(),
  setPointerPress: (next) => setPointerPress(next),
  setMousePosition: (pos) => setMousePosition(pos),
  setPointerSelection: (cell, tool) => setPointerSelection(cell, tool),
  refreshCrossModeUnlocks: () => refreshCrossModeUnlocks(),
  unlockAudio: () => unlockAudio(),
});

setSnapshotReader(() => ({
  mode: "Survival",
  schemaVersion: SAVE_VERSION,
  phase,
  seed: survival?.seed,
  ageSec: survival ? Math.floor(survival.age) : undefined,
  day: dailyClock?.day,
  weather: weatherMods?.name,
  raidStage: survival?.raid?.stage,
  hero: player
    ? { x: Math.round(player.x), y: Math.round(player.y), hp: player.hp }
    : undefined,
}));

changeMode("survival");
requestAnimationFrame(frame);
