import { directorDirective } from "../core/tensionDirector";
import {
  createSurvivalSeedEnemy,
  getSharedSurvivalEnemies,
} from "../shared/monsterCatalog.js";
import { toriiWardAt } from "../systems/myth/mythAutomation.ts";
import {
  hasSacredInfluence,
  trackedSacredTrees,
} from "../systems/myth/sacredTrees.ts";
import {
  campProjectComplete,
  campTier,
} from "../systems/survival/campProjects.ts";
import {
  advanceRaid,
  finishRaid,
  raidForecast,
} from "../systems/survival/nightForecast.ts";
import { raidSpawnPoints } from "../systems/survival/raidSpawn.ts";
import { raidBudget, raidRules } from "../systems/survival/rhythm.js";
import { SIZE, point, raidAdvice } from "./config.js";
import { createEncounters } from "./encounters.js";
import { createRaidDefense } from "./raidDefense.js";

const warningCues = ["", "raidWind", "raidGrowl", "raidClose"];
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
    spawnView,
    syncSurvivalLight,
    releaseRaidProjectiles,
    announceWinter,
    writeSave,
  } = deps;

  const defense = createRaidDefense(deps);
  const encounters = createEncounters(deps);

  function spawnRaid() {
    const { survival, dailyClock, enemies, plantRegistry } = getState();
    const trees = trackedSacredTrees(plantRegistry, survival.age);
    const raid = survival.raid;
    const day = dailyClock.day;
    const points = raidSpawnPoints({
      seed: survival.seed ?? 0,
      day,
      age: survival.age,
      remaining: raid.remaining,
      center: point(camp.x, camp.y),
      peacefulNight: survival.peacefulNight,
      view: spawnView(),
      tile: SIZE,
      guarded:
        survival.fuel > 0 &&
        campProjectComplete(survival.campProjects, "watchPyre"),
      routes: defense.approaches().spawnRoutes,
      grid: syncSurvivalLight(),
      warded: (x, y) =>
        Boolean(toriiWardAt(survival.myth, x, y, day)) ||
        hasSacredInfluence(trees, x, y, "wardRadius", "shinboku_cedar"),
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
    raid.retryAt =
      survival.age +
      raidRules.retrySec / directorDirective(survival).spawnRateMultiplier;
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
        budget && defense.inBeaconProtection() ? 1 : budget,
      );
      if (event === "warning") {
        const message = `${forecast.direction} raid in ${Math.ceil(forecast.seconds)} s. ${raidAdvice[forecast.weakness]}`;
        announceWinter(message, warningCues[raid.warning]);
        writeSave();
      }
      if (event === "arrival") {
        defense.clearRaidPaths();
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
      announceWinter("Raid repelled. Collect Ember Dust at dawn.");
      writeSave();
    }
  }

  return {
    ...defense,
    spawnRaid,
    cancelCampRaid,
    tickRaid,
    ...encounters,
  };
}
