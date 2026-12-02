import { applyBurn, applyChill } from "../systems/buffs.ts";
import { campApproaches } from "../systems/survival/campApproach.ts";
import { raidForecast, raidPlan } from "../systems/survival/nightForecast.ts";
import { raidApproach } from "../systems/survival/raidSpawn.ts";
import {
  survivalCellKey as cellKey,
  insideSurvivalCamp as insideCamp,
} from "../systems/survival/survivalBiomes.ts";
import { neighbors } from "../systems/world/elementGrid.ts";
import { BEACON_PROTECTION_TILES, SIZE, distance, point } from "./config.js";

export const MAX_RAID_ICE = 24;

function hasNearbyBrazier(builds, x, y) {
  for (const [dx, dy] of neighbors) {
    const build = builds[cellKey(x + dx, y + dy)];
    if (build === "brazier" || build === "emberBrazier") return true;
  }
  return false;
}

export function createRaidDefense({
  camp,
  tuning,
  getState,
  validCell,
  clearAt,
  worldCell,
  presentElements,
}) {
  let raidPaths = null;
  let recoveryRaidPaths = null;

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

  const inBeaconProtection = () =>
    nearbyStructure("miniBeacon", BEACON_PROTECTION_TILES);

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
      if (!hasNearbyBrazier(survival.builds, x, y)) return;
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
  };
}
