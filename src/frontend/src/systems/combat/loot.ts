import type { DropDef } from "@/core/dataTypes";
import { removeEnemy } from "@/core/enemyRoster";
import { EVT, makeEvent } from "@/core/events";
import { drawStream } from "@/core/rngStreams";
import { adventureTier } from "@/core/spatialEncounters";
import { lootProbability } from "@/core/spatialGradient";
import { directorSupplyBias } from "@/core/tensionDirector";
import type { EnemyState, GameEvent, RunState, Systems } from "@/core/types";
import { getAdventureSpecial } from "@/entities/adventureSpecialEnemies";
import { INK_RESONANCE } from "@/features/ink/sim/inkAbilityConfig";
import { getInkState } from "@/features/ink/sim/inkPolarity";
import { inkResonance } from "@/features/ink/sim/inkResonance";
import { discoverRecipes } from "@/systems/recipeBook";
import { addItem, freeSpace } from "../inventory";
import { countBeaconSeals } from "../world/dawn";
import { runTerrain } from "../world/runTerrain";
import { rewardAdventureBoon } from "./adventureBoonRewards";
import { difficultyModifiers } from "./difficultyContracts";
import { enemyPool } from "./spawnPopulation";
import { categoryOf } from "./spawnRules";
import {
  TENSION,
  TENSION_PEAK_SPAWN,
  recordPeakDefeat,
} from "./tensionDirector";

const PICKUP_RADIUS_PX = 20;

export function spawnLoot(
  state: RunState,
  itemId: string,
  count: number,
  x: number,
  y: number,
  pickupId: string | null,
): void {
  const id = pickupId ?? `loot_${state.idCounter++}`;
  state.groundLoot[id] = {
    id,
    itemId,
    count,
    x,
    y,
    pickupId,
    refusedNotified: false,
  };
}

function fixedDropIssued(state: RunState, pickupId: string): boolean {
  return (
    Object.hasOwn(state.groundLoot, pickupId) ||
    state.collectedPickups.includes(pickupId)
  );
}

/** Each entry rolls independently; fixed drops keep the same ID until collected. */
function rollDrops(
  state: RunState,
  sys: Systems,
  drops: readonly DropDef[],
  x: number,
  y: number,
  bonus = 0,
  respite = false,
): void {
  const tier = adventureTier(sys, x, y);
  for (const drop of drops) {
    if (drop.pickupId && fixedDropIssued(state, drop.pickupId)) continue;
    const probability =
      drop.pickupId || drop.probability === 0
        ? drop.probability
        : lootProbability(drop.probability, drop.itemId, tier) *
          (1 + bonus + (respite ? directorSupplyBias(state, drop.itemId) : 0));
    if (
      probability < 1 &&
      !(probability > 0 && drawStream(state, "loot") < probability)
    )
      continue;
    spawnLoot(state, drop.itemId, drop.count, x, y, drop.pickupId ?? null);
  }
}

function checkEncounter(
  state: RunState,
  sys: Systems,
  regionId: string,
  x: number,
  y: number,
  events: GameEvent[],
): void {
  const region = sys.data.regions.get(regionId);
  const reward = region?.encounterId
    ? sys.data.encounters.get(region.encounterId)
    : undefined;
  if (!region || !reward) return;
  const cleared = reward.members.every((m) => {
    const defeated = region.residentSpawns.filter(
      (s) =>
        s.enemyId === m.enemyId && state.changesByObjectId[s.spawnId]?.defeated,
    );
    return defeated.length >= m.count;
  });
  if (!cleared) return;
  const fresh = reward.drops.some(
    (d) => !d.pickupId || !fixedDropIssued(state, d.pickupId),
  );
  rollDrops(state, sys, reward.drops, x, y);
  if (fresh)
    events.push(
      makeEvent("encounter.cleared", x, y, {
        encounterId: reward.encounterId,
        regionId,
      }),
    );
}

type ResidentRegion = Systems["data"]["regionList"][number];
const residentRegionIds = new WeakMap<
  Systems["data"]["regionList"],
  {
    entries: readonly (readonly [
      ResidentRegion,
      ResidentRegion["residentSpawns"],
    ])[];
    ids: Map<string, string>;
  }
>();
function residentRegionId(sys: Systems, spawnId: string) {
  const regions = sys.data.regionList;
  let cached = residentRegionIds.get(regions);
  // Rebuild the first-match index when the editor replaces a region or its roster.
  let stale = cached?.entries.length !== regions.length;
  if (cached && !stale) {
    for (let i = 0; i < regions.length; i++) {
      const region = regions[i];
      const [before, spawns] = cached.entries[i];
      if (before !== region || spawns !== region.residentSpawns) {
        stale = true;
        break;
      }
    }
  }
  if (!cached || stale) {
    const entries = regions.map(
      (region) => [region, region.residentSpawns] as const,
    );
    const ids = new Map<string, string>();
    for (const [region, spawns] of entries) {
      for (const spawn of spawns) {
        if (spawn && !ids.has(spawn.spawnId)) ids.set(spawn.spawnId, region.id);
      }
    }
    cached = { entries, ids };
    residentRegionIds.set(regions, cached);
  }
  return cached.ids.get(spawnId);
}
/** Removes a defeated enemy, records resident defeats by spawn id, drops loot and checks rewards. */
export function defeatEnemy(
  state: RunState,
  sys: Systems,
  enemy: EnemyState,
  events: GameEvent[],
  playerKill = true,
): void {
  if (state.enemiesById[enemy.id] !== enemy) return;
  removeEnemy(state, enemy.id);
  const def = sys.data.enemies.get(enemy.enemyId);
  if (enemy.nightRound === null) {
    state.changesByObjectId[enemy.spawnId] = { defeated: true };
  }
  events.push(
    makeEvent(EVT.enemyDefeated, enemy.x, enemy.y, {
      enemyId: enemy.enemyId,
      id: enemy.id,
    }),
  );
  if (difficultyModifiers(state).iceOnDeath) {
    const tile = sys.data.tileSize;
    state.elements.freeze(
      Math.floor(enemy.x / tile),
      Math.floor(enemy.y / tile),
      runTerrain(state, sys),
      events,
      true,
    );
  }
  if (def) {
    const bonus =
      playerKill && getInkState(state).stage === 4
        ? inkResonance(state).chainLevel * INK_RESONANCE.chainLootBonusPerLevel
        : 0;
    rollDrops(state, sys, def.drops, enemy.x, enemy.y, bonus, playerKill);
  }
  const peakCleared =
    enemy.spawnId === TENSION_PEAK_SPAWN &&
    state.tension !== undefined &&
    recordPeakDefeat(state.tension, enemy.id);
  if (peakCleared) {
    for (const { itemId, count } of TENSION.reward)
      spawnLoot(state, itemId, count, enemy.x, enemy.y, null);
    events.push(
      makeEvent(EVT.tensionReward, enemy.x, enemy.y, { items: TENSION.reward }),
    );
    events.push(
      makeEvent(EVT.saveDue, null, null, { reason: "tension_reward" }),
    );
  }
  if (enemy.nightRound === null) {
    const regionId = residentRegionId(sys, enemy.spawnId);
    if (regionId !== undefined)
      checkEncounter(state, sys, regionId, enemy.x, enemy.y, events);
  }
  const elite =
    playerKill &&
    (enemy.boss === true ||
      def?.seedType === "warden_phase" ||
      def?.attack.type === "alternating" ||
      (enemy.category ?? categoryOf(enemy.enemyId)) === "elite");
  rewardAdventureBoon(state, sys, events, peakCleared, elite);
  try {
    if (def)
      getAdventureSpecial(def.id, def.specialKey)?.onKilled?.(
        enemy,
        state,
        sys,
        events,
      );
  } finally {
    enemyPool.release(enemy);
  }
  if (def?.drops.some(({ pickupId }) => pickupId && state.groundLoot[pickupId]))
    events.push(makeEvent(EVT.saveDue, null, null, { reason: "fixed_drop" }));
}

/**
 * Walk-over pickup of ground loot. A full stack leaves the loot on the ground (notified once)
 * until the player makes room. Fixed pickups update collectedPickups and, for seals, seals.
 */
export function collectGroundLoot(
  state: RunState,
  sys: Systems,
  events: GameEvent[],
): void {
  const { hero } = state;
  for (const id in state.groundLoot) {
    const loot = state.groundLoot[id];
    const dx = loot.x - hero.x;
    const dy = loot.y - hero.y;
    if (
      (Math.abs(dx) > PICKUP_RADIUS_PX && !Number.isNaN(dy)) ||
      (Math.abs(dy) > PICKUP_RADIUS_PX && !Number.isNaN(dx)) ||
      Math.hypot(dx, dy) > PICKUP_RADIUS_PX
    ) {
      loot.refusedNotified = false;
      continue;
    }
    if (!addItem(sys.data, state.inventory, loot.itemId, loot.count)) {
      if (!loot.refusedNotified) {
        loot.refusedNotified = true;
        events.push(
          makeEvent(EVT.pickupRefused, loot.x, loot.y, {
            itemId: loot.itemId,
            reason: "inventory_full",
            groundLoot: true,
            count: loot.count,
            shortfall:
              loot.count - freeSpace(sys.data, state.inventory, loot.itemId),
          }),
        );
      }
      continue;
    }
    discoverRecipes(state, sys, events);
    delete state.groundLoot[id];
    events.push(
      makeEvent(EVT.itemPicked, loot.x, loot.y, {
        itemId: loot.itemId,
        count: loot.count,
        pickupId: loot.pickupId,
      }),
    );
    if (loot.pickupId) {
      state.collectedPickups.push(loot.pickupId);
      if (
        loot.itemId === "ember_seal" &&
        !state.seals.includes(loot.pickupId)
      ) {
        state.seals.push(loot.pickupId);
        events.push(
          makeEvent(EVT.sealCollected, loot.x, loot.y, {
            pickupId: loot.pickupId,
            count: countBeaconSeals(state),
          }),
        );
      }
    }
  }
}
