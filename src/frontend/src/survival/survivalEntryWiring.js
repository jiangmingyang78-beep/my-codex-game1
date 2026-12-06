import { climateForDay } from "../core/cyclePressureSystem";
import { currentFolklore } from "../systems/myth/folkloreWeather";
import { toriiWardAt } from "../systems/myth/mythAutomation";
import {
  hasSacredInfluence,
  trackedSacredTrees,
} from "../systems/myth/sacredTrees";
import { activateMythTool } from "./mythGearRuntime.js";
import { entryImports } from "./survivalEntryImports.js";
import { advanceSurvivalPressure } from "./survivalPressure.js";
import { stateView, wireDeps } from "./survivalWireHelper.js";
import { bindSurvivalWorldFiles } from "./survivalWorldFiles.js";

const {
  SIZE,
  createAdventureGear,
  createCampActivities,
  createCampTechAndCraft,
  createFarmingAndActions,
  createMinimapAndHud,
  createRaidsAndEncounters,
  createSurvivalCombat,
  createSurvivalRenderer,
  createSurvivalSave,
} = entryImports;

const setPhaseOf = (run) => (nextPhase) => {
  run.phase = nextPhase;
};

export function wireSurvivalSaveGear(run) {
  const setPhase = setPhaseOf(run);
  const saveState = stateView(run, {
    fishing: () => run.getFishingState().fishing,
    critterWork: () => run.getCritterWork(),
    craftJob: () => run.getCraftJob(),
  });
  const { files, makeSurvival, ...saveApi } = createSurvivalSave(
    wireDeps(run, ["setMessage", "clearGameplayInput"], {
      getState: () => saveState,
      setPhase,
    }),
  );
  Object.assign(run, saveApi);
  run.saveHelperMakeSurvival = makeSurvival;
  bindSurvivalWorldFiles(run.$, files, (id) => run.changeMode("survival", id));

  const gearFwd = [
    "say",
    "renderHud",
    "drawMini",
    "inView",
    "shadow",
    "sprite",
    "rect",
  ];
  Object.assign(
    run,
    createAdventureGear(
      wireDeps(run, gearFwd, {
        setPhase,
        clearAdventureInput: () => {
          run.keys.clear();
          run.interactionBuffered = false;
          run.attackBuffer = 0;
          run.clearPointer();
        },
      }),
    ),
  );
}

export function wireSurvivalProjects(run) {
  const projectState = stateView(run, {
    activeQuickSlot: () => run.getActiveQuickSlot(),
  });
  const fwd = [
    "clearGameplayInput",
    "canReachCell",
    "drawBuildBounce",
    "setMessage",
    "say",
    "survivalHud",
    "quickSlotMarkup",
    "quickItemCount",
    "startAction",
  ];
  Object.assign(
    run,
    createCampTechAndCraft(
      wireDeps(run, fwd, {
        getWell: () => run.well,
        getSurvivalCamp: () => run.survivalCamp,
        getState: () => projectState,
        setPhase: setPhaseOf(run),
      }),
    ),
  );
}

export function wireSurvivalActivities(run) {
  const raidFwd = [
    "worldCell",
    "sameTile",
    "releaseRaidProjectiles",
    "say",
    "paintLandmarkControls",
    "dropGroundItems",
    "renderHud",
    "finish",
    "canReachCell",
  ];
  Object.assign(
    run,
    createRaidsAndEncounters(
      wireDeps(run, raidFwd, {
        setEnemies: (next) => {
          run.enemies = next;
        },
        nextNightSerial: () => run.nightSerial++,
        incrementObstacleVersion: () => {
          run.obstacleVersion++;
        },
      }),
    ),
  );

  const activityState = stateView(run, { craftJob: () => run.getCraftJob() });
  const campFwd = [
    "worldCell",
    "sameTile",
    "featureAt",
    "buildingBlocks",
    "cultivatedAt",
    "ripeCrop",
    "clearVisibleCells",
    "dropGroundItems",
    "setMessage",
    "actionAt",
    "updatePickupBar",
    "survivalHud",
    "canReachCell",
    "heldQuickItem",
    "clearCombatPath",
  ];
  Object.assign(
    run,
    createCampActivities(
      wireDeps(run, campFwd, {
        getSurvivalRoads: () => run.survivalRoads,
        getSurvivalCamp: () => run.survivalCamp,
        getState: () => activityState,
      }),
    ),
  );
}

export function wireSurvivalCombat(run) {
  const combatState = stateView(run, {
    pointerPress: () => run.getPointerPress(),
    craftJob: () => run.getCraftJob(),
  });
  const fwd = [
    "startAction",
    "rect",
    "renderHud",
    "setMessage",
    "say",
    "finish",
    "interactCell",
    "heldTool",
    "cultivatedAt",
    "actSurvival",
    "tapTerrain",
    "attackToward",
    "worldCell",
    "sameTile",
    "dropGroundItems",
  ];
  Object.assign(
    run,
    createSurvivalCombat(
      wireDeps(run, fwd, {
        getState: () => combatState,
        sacredWardAt: (enemy) => {
          if (!run.survival) return false;
          const { x, y } = run.worldCell(enemy);
          const trees = trackedSacredTrees(run.plantRegistry, run.survival.age);
          return hasSacredInfluence(trees, x, y, "wardRadius");
        },
        toriiAtEnemy: (enemy, shadow) => {
          const { survival, dailyClock } = run;
          if (!survival) return;
          const day = dailyClock.day;
          if (
            !shadow &&
            (climateForDay(day).hazard ||
              currentFolklore(survival.myth, survival.age)?.id !==
                "hyakki_mist")
          )
            return;
          return toriiWardAt(
            survival.myth,
            enemy.x / SIZE - 0.5,
            enemy.y / SIZE - 0.5,
            day,
          );
        },
        onDefeated: () => {
          run.defeated++;
        },
        setFlash: (value) => {
          run.flash = value;
        },
        clearAttackBuffer: () => {
          run.attackBuffer = 0;
        },
      }),
    ),
  );
}

export function wireSurvivalHud(run) {
  const hudState = stateView(run, {
    exploration: () => run.elementGrid?.exploration,
  });
  const fwd = [
    "clearGameplayInput",
    "clearPointer",
    "cancelPointerAction",
    "worldCell",
  ];
  Object.assign(
    run,
    createMinimapAndHud(
      wireDeps(run, fwd, {
        getWell: () => run.well,
        getState: () => hudState,
        setPhase: setPhaseOf(run),
        getFishingSpots: () => run.getFishingState().fishingSpots,
      }),
    ),
  );
}

export function wireSurvivalFarming(run) {
  const farm = createFarmingAndActions(
    wireDeps(run, ["clearVisibleCells", "actionAt"], {
      getSurvivalCamp: () => run.survivalCamp,
      getWell: () => run.well,
      setWeatherMods: (nextMods) => {
        run.weatherMods = nextMods;
      },
      setDayTime: (nextDayTime) => {
        run.dayTime = nextDayTime;
      },
      setEmberBrazierTime: (nextTime) => {
        run.emberBrazierTime = nextTime;
      },
      incrementObstacleVersion: (x, y) => {
        if (x !== undefined && y !== undefined)
          run.elementGrid.terrainChanged(x, y);
        run.obstacleVersion++;
      },
      advanceSleepingCondition: (dt, before, at) =>
        advanceSurvivalPressure(run, dt, before, dt > 0, at, dt > 0),
      activateMythTool: (id, cell) => activateMythTool(run, id, cell),
      clearAttackBuffer: () => {
        run.attackBuffer = 0;
      },
    }),
  );
  Object.assign(run, farm);
  return { canReachCell: farm.canReachCell };
}

export function wireSurvivalRenderer(run) {
  const search = new URLSearchParams(globalThis.location?.search);
  Object.assign(
    run,
    createSurvivalRenderer(
      wireDeps(run, [], {
        basinFogEnabled: !import.meta.env.DEV || !search.has("noBasinFog"),
        terrainCacheEnabled:
          !import.meta.env.DEV || search.get("terrainCache") !== "0",
        getWell: () => run.well,
        getTerrainHelpers: () => run,
        resetMiniClock: () => {
          run.clock = 0;
        },
        drawFishingSplash: (...args) => run.fishingSplash.draw(...args),
      }),
    ),
  );
  run.healingPickupId = run.contentId("pickup", "heal");
}
