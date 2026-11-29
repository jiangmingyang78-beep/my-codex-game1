import {
  createSurvivalSeedEnemy,
  getSharedSurvivalEnemies,
} from "../shared/monsterCatalog.js";
import { applyBurn, applyChill } from "../systems/buffs.ts";
import { campApproaches } from "../systems/survival/campApproach.ts";
import {
  campProjectComplete,
  campTier,
} from "../systems/survival/campProjects.ts";
import { encounterById } from "../systems/survival/encounterCatalog.ts";
import {
  activateEncounter,
  discoverEncounter,
} from "../systems/survival/landmarks.ts";
import {
  advanceRaid,
  finishRaid,
  raidForecast,
  raidPlan,
} from "../systems/survival/nightForecast.ts";
import { spawnPlant } from "../systems/survival/plantSystem.ts";
import {
  raidApproach,
  raidSpawnPoints,
} from "../systems/survival/raidSpawn.ts";
import { raidBudget, raidRules } from "../systems/survival/rhythm.js";
import {
  survivalCellKey as cellKey,
  insideSurvivalCamp as insideCamp,
} from "../systems/survival/survivalBiomes.ts";
import { neighbors } from "../systems/world/elementGrid.ts";
import {
  BEACON_PROTECTION_TILES,
  SIZE,
  distance,
  point,
  raidAdvice,
} from "./config.js";

export const MAX_RAID_ICE = 24;

const warningCues = ["", "raidWind", "raidGrowl", "raidClose"];
const examineReach = SIZE * 1.6;
const countLivingRaiders = (enemies) => {
  let count = 0;
  for (const enemy of enemies) {
    if (enemy.raid && enemy.hp > 0) count++;
  }
  return count;
};

export function createRaidsAndEncounters(deps) {
  const {
    camp,
    tuning,
    rates,
    nightMobPool,
    enemyAoeZones,
    getState,
    setEnemies,
    nextNightSerial,
    incrementObstacleVersion,
    validCell,
    clearAt,
    worldCell,
    sameTile,
    presentElements,
    spawnView,
    syncSurvivalLight,
    releaseRaidProjectiles,
    announceWinter,
    writeSave,
    say,
    showEncounterToast,
    paintLandmarkControls,
    dropGroundItems,
    maxHealth,
    renderHud,
    finish,
    canReachCell,
  } = deps;

  let raidPaths = null;
  let recoveryRaidPaths = null;
  let previousEncounterCell = null;

  function nearbyStructure(kind, tiles) {
    const { survival, player } = getState();
    const origin = worldCell(player);
    const range = tiles * SIZE;
    for (let y = origin.y - tiles; y <= origin.y + tiles; y++) {
      for (let x = origin.x - tiles; x <= origin.x + tiles; x++) {
        if (
          survival.builds[cellKey(x, y)] === kind &&
          distance(player, point(x, y)) <= range
        ) {
          return true;
        }
      }
    }
    return false;
  }

  function inBeaconProtection() {
    return nearbyStructure("miniBeacon", BEACON_PROTECTION_TILES);
  }

  function walkableRaidCell(x, y) {
    const p = point(x, y);
    return validCell(x, y) && clearAt(p.x, p.y);
  }

  function approaches() {
    if (raidPaths) return raidPaths;
    const { survival, dailyClock } = getState();
    const { direction } = raidPlan(survival.seed, dailyClock.day);
    recoveryRaidPaths = null;
    raidPaths = raidApproach(
      camp,
      direction,
      tuning.minSpawnRadius,
      tuning.maxSpawnRadius,
      walkableRaidCell,
      insideCamp,
      survival.raid.approach,
    );
    survival.raid.approach = raidPaths.marker;
    return raidPaths;
  }

  // Old saves may include raiders that entered elsewhere before directional forecasts.
  function raidRecoveryPaths() {
    if (!recoveryRaidPaths) {
      recoveryRaidPaths = campApproaches(
        camp,
        tuning.maxSpawnRadius + 1,
        walkableRaidCell,
      );
    }
    return recoveryRaidPaths;
  }

  function clearRaidPaths() {
    raidPaths = null;
  }

  function layRaidIce({ x, y }) {
    const {
      survival,
      dailyClock,
      dayTime,
      elementGrid,
      elementTerrain,
      navigation,
    } = getState();
    const { tonight } = raidForecast(
      survival.seed,
      dailyClock,
      dayTime,
      survival.raid,
    );
    if (
      survival.peacefulNight ||
      !tonight ||
      survival.raidIce.length >= MAX_RAID_ICE ||
      elementTerrain.fireproof(x, y) ||
      !approaches().defenseCells.has(`${x},${y}`) ||
      survival.raidIce.some((cell) => cell.x === x && cell.y === y)
    ) {
      return false;
    }
    const events = [];
    navigation.freeze(x, y, events);
    if (!elementGrid.at(x, y)?.frostZone) return false;
    survival.raidIce.push({ x, y });
    presentElements(events);
    return true;
  }

  function refreshRaidIce() {
    const { survival, navigation } = getState();
    if (!survival.raidIce.length) return;
    const events = [];
    for (const { x, y } of survival.raidIce) navigation.freeze(x, y, events);
    presentElements(events);
  }

  function exposeRaider(enemy) {
    const { survival, elementGrid, elementTerrain, navigation } = getState();
    const { x, y } = worldCell(enemy);
    const resist = enemy._def.elementResistance;
    const tile = elementGrid.at(x, y);
    if (tile?.frostZone) applyChill(enemy, survival.age, 1, 0.35, resist);
    const id = `${x},${y}`;
    if (enemy.raidDefenseCell === id) return;
    enemy.raidDefenseCell = id;
    if (!tile?.burning) {
      if (elementTerrain.fireproof(x, y)) return;
      const hot = neighbors.some(([dx, dy]) => {
        const build = survival.builds[cellKey(x + dx, y + dy)];
        return build === "brazier" || build === "emberBrazier";
      });
      if (!hot) return;
      if (!tile?.scorched) {
        const events = [];
        navigation.ignite(x, y, events);
        presentElements(events);
      }
      const heated = elementGrid.at(x, y);
      if (!heated?.burning && !heated?.scorched) return;
    }
    applyBurn(enemy, survival.age, 1.25, resist);
  }

  function spawnRaid() {
    const { survival, dailyClock, enemies } = getState();
    const raid = survival.raid;
    const day = dailyClock.day;
    const center = point(camp.x, camp.y);
    const points = raidSpawnPoints({
      seed: survival.seed ?? 0,
      day,
      age: survival.age,
      remaining: raid.remaining,
      center,
      peacefulNight: survival.peacefulNight,
      view: spawnView(),
      tile: SIZE,
      guarded:
        survival.fuel > 0 &&
        campProjectComplete(survival.campProjects, "watchPyre"),
      routes: approaches().spawnRoutes,
      grid: syncSurvivalLight(),
      tuning,
      enemies,
      pool: getSharedSurvivalEnemies(day),
    });
    for (const { enemyId, x, y } of points) {
      const mob = createSurvivalSeedEnemy(
        enemyId,
        x,
        y,
        nextNightSerial(),
        nightMobPool.take(),
      );
      mob.raid = true;
      mob.raidApproachReached = false;
      mob.persistent = true;
      enemies.push(mob);
      raid.remaining--;
    }
    raid.retryAt = survival.age + raidRules.retrySec;
  }

  function cancelCampRaid() {
    const { survival, enemies } = getState();
    const raid = survival.raid;
    raid.stage = "expired";
    raid.remaining = 0;
    setEnemies(
      enemies.filter((enemy) => {
        if (!enemy.raid) return true;
        if (enemy._def) nightMobPool.release(enemy);
        return false;
      }),
    );
    releaseRaidProjectiles();
    for (let i = enemyAoeZones.length - 1; i >= 0; i--) {
      if (enemyAoeZones[i].raid) enemyAoeZones.splice(i, 1);
    }
  }

  function tickRaid() {
    const { survival, dailyClock, dayTime, weatherMods, enemies } = getState();
    const raid = survival.raid;
    if (survival.peacefulNight) {
      if (
        raid.stage === "active" ||
        raidForecast(survival.seed, dailyClock, dayTime, raid).due
      ) {
        cancelCampRaid();
        writeSave();
      }
      return;
    }
    if (raid.day !== dailyClock.day) return;
    if (raid.stage === "waiting") {
      const forecast = raidForecast(survival.seed, dailyClock, dayTime, raid);
      const budget = forecast.due
        ? raidBudget(
            dailyClock.day,
            campTier(survival.campProjects),
            rates.clearNightWaveSize,
            weatherMods.spawnRateMult,
          )
        : 0;
      const event = advanceRaid(
        raid,
        forecast,
        budget && inBeaconProtection() ? 1 : budget,
      );
      if (event === "warning") {
        const message = `${forecast.direction} raid in ${Math.ceil(forecast.seconds)} s. ${raidAdvice[forecast.weakness]}`;
        announceWinter(message, warningCues[raid.warning]);
        writeSave();
      }
      if (event === "arrival") {
        clearRaidPaths();
        announceWinter(
          `Night raid arriving from the ${forecast.direction.toLowerCase()}!`,
          "raidClose",
        );
      }
    }
    if (raid.stage !== "active") return;
    if (raid.remaining && survival.age >= raid.retryAt) {
      spawnRaid();
      writeSave();
    }
    if (finishRaid(raid, countLivingRaiders(enemies))) {
      announceWinter(
        "The attackers have all been defeated. The ashes will be harvested at dawn).",
      );
      writeSave();
    }
  }

  function observeEncounters() {
    const { survival, player, seededWorld, plantRegistry } = getState();
    const here = worldCell(player);
    if (previousEncounterCell && sameTile(previousEncounterCell, here)) return;
    previousEncounterCell = here;
    for (const site of seededWorld?.encounters ?? []) {
      if (discoverEncounter(survival.encounterProgress, site, here)) {
        for (const e of site.entities) {
          if (e.kind === "plant") {
            incrementObstacleVersion();
            spawnPlant(plantRegistry, e.ref, e.x, e.y, { stage: 2 });
          }
        }
        const message = `Find out what a surprise is  ·  ${encounterById.get(site.templateId).name}`;
        say(message);
        showEncounterToast(message, 2800);
        paintLandmarkControls();
        writeSave();
      }
      if (site.trigger.event.kind === "trap" && sameTile(here, site.trigger)) {
        resolveSite(site);
      }
    }
  }

  function spawnEncounterEnemies(site, saved = null) {
    const { enemies } = getState();
    for (const [index, entity] of site.entities.entries()) {
      if (entity.kind !== "enemy") continue;
      const key = `${site.id}:${index}`;
      const snapshot = saved?.[key];
      if (
        saved !== null &&
        (!Number.isFinite(snapshot?.hp) || snapshot.hp <= 0)
      ) {
        continue;
      }
      const origin = point(entity.x, entity.y);
      const mob = createSurvivalSeedEnemy(
        entity.ref,
        origin.x,
        origin.y,
        nextNightSerial(),
      );
      mob.persistent = true;
      mob.encounterEnemyKey = key;
      if (snapshot) {
        mob.hp = Math.min(mob.max, snapshot.hp);
        if (
          Number.isFinite(snapshot.x) &&
          Number.isFinite(snapshot.y) &&
          clearAt(snapshot.x, snapshot.y)
        ) {
          mob.x = snapshot.x;
          mob.y = snapshot.y;
        }
      }
      enemies.push(mob);
    }
  }

  function resolveSite(site) {
    const { survival, player } = getState();
    const result = activateEncounter(
      survival.encounterProgress,
      site,
      survival.seed,
    );
    if (!result) return false;
    const at = point(site.trigger.x, site.trigger.y);
    dropGroundItems(at, result.loot);
    if (result.event.kind === "heal") {
      player.hp = Math.min(maxHealth(), player.hp + 2);
    }
    if (result.event.kind === "trap") {
      player.hp = Math.max(0, player.hp - 1);
      player.hurt = 1;
    }
    spawnEncounterEnemies(site);
    renderHud();
    say(result.event.message);
    writeSave();
    if (player.hp <= 0) finish(false);
    return true;
  }

  function examineSite(cell, nearby = false) {
    const { player, seededWorld } = getState();
    for (const site of seededWorld?.encounters ?? []) {
      const p = site.trigger;
      if (
        !canReachCell(p) ||
        (!sameTile(cell, p) &&
          !(nearby && distance(player, point(p.x, p.y)) <= examineReach))
      ) {
        continue;
      }
      if (!resolveSite(site)) say("It's been explored here.");
      return true;
    }
    return false;
  }

  function resetEncounterTracking() {
    previousEncounterCell = null;
  }

  return {
    nearbyStructure,
    inBeaconProtection,
    walkableRaidCell,
    approaches,
    raidRecoveryPaths,
    clearRaidPaths,
    layRaidIce,
    refreshRaidIce,
    exposeRaider,
    spawnRaid,
    cancelCampRaid,
    tickRaid,
    observeEncounters,
    spawnEncounterEnemies,
    resolveSite,
    examineSite,
    resetEncounterTracking,
  };
}
