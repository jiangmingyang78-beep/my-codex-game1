import { clampStep } from "@/core/clock";
import { EVT, makeEvent } from "@/core/events";
import { rollRun } from "@/core/rng";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { spawnLoot } from "../combat/loot";
import { inkAdjustedMaxHp } from "../ink/inkWorldSim";
import { heroMaxHp } from "../itemEffects";
import {
  grantStartingSupplies,
  loadoutOptions,
  loadoutQuotas,
  lockLoadoutForCombat,
} from "./eternalLoadout";
import {
  ETERNAL,
  type EternalHud,
  type EternalRunRuntime,
  createEternalRuntime,
  getEternalRuntime,
} from "./eternalRuntime";
import {
  eternalEnemyCount,
  eternalHpMultiplier,
  spawnEternalBoss,
  spawnEternalWave,
} from "./eternalSpawn";

const MAX_GROUND_LOOT = 40;

/** Attaches a fresh director to the run and hands out the starting supplies. */
export function initEternalRun(state: RunState, sys: Systems): void {
  createEternalRuntime(state);
  suppressQuestDrops(state, sys);
  grantStartingSupplies(state, sys);
  refillHero(state, sys);
}

/** Prevents adventure-only quest seals/beacon hearts from dropping onto the arena floor. */
function suppressQuestDrops(state: RunState, sys: Systems): void {
  for (const enemy of sys.data.enemies.values()) {
    for (const drop of enemy.drops) {
      if (
        drop.pickupId &&
        sys.data.items.get(drop.itemId)?.type === "quest" &&
        !state.collectedPickups.includes(drop.pickupId)
      ) {
        state.collectedPickups.push(drop.pickupId);
      }
    }
  }
}

/** Ends the preparation phase on the next step. */
export function skipEternalPrep(state: RunState): void {
  const rt = getEternalRuntime(state);
  if (rt?.phase === "prep") rt.prepRemainingSec = 0;
}

function notice(
  events: GameEvent[],
  message: string,
  tone: "good" | "warn",
): void {
  events.push(makeEvent(EVT.notice, null, null, { message, tone }));
}

function refillHero(state: RunState, sys: Systems): void {
  const { hero } = state;
  const { stats } = sys.data.balance;
  hero.hp = inkAdjustedMaxHp(
    state,
    heroMaxHp(sys.data, state.inventory, state.heroId),
  );
  hero.hunger = stats.hunger.max;
  hero.light = stats.light.max;
  hero.hungerDamageSec = 0;
  hero.darknessDamageSec = 0;
}

function dropSupply(state: RunState, x: number, y: number): void {
  const total = ETERNAL.supplyDrops.reduce((sum, d) => sum + d.weight, 0);
  let roll = rollRun(state) * total;
  let itemId: string = ETERNAL.supplyDrops[0].itemId;
  for (const drop of ETERNAL.supplyDrops) {
    roll -= drop.weight;
    if (roll < 0) {
      itemId = drop.itemId;
      break;
    }
  }
  const ids = Object.keys(state.groundLoot);
  if (ids.length >= MAX_GROUND_LOOT) delete state.groundLoot[ids[0]];
  spawnLoot(state, itemId, 1, x, y, null);
}

/** Counts kills from this frame's events and rolls the 28% sustain drop at each kill. */
function countKills(
  state: RunState,
  rt: EternalRunRuntime,
  events: readonly GameEvent[],
): void {
  for (const e of events) {
    if (e.type !== EVT.enemyDefeated) continue;
    rt.kills++;
    if (
      state.status === "playing" &&
      e.x !== null &&
      e.y !== null &&
      rollRun(state) < ETERNAL.supplyDropChance
    )
      dropSupply(state, e.x, e.y);
  }
}

function spawnInterval(combatSec: number): number {
  return Math.max(1, 1 + 1.4 * Math.exp(-combatSec / 240));
}

function creditRate(combatSec: number): number {
  const minutes = combatSec / 60;
  return 0.85 + minutes * 0.45 + minutes ** 1.35 * 0.15;
}

function beginCombat(
  state: RunState,
  sys: Systems,
  rt: EternalRunRuntime,
  events: GameEvent[],
): void {
  lockLoadoutForCombat(state, sys);
  rt.phase = "combat";
  state.elapsedSec = Math.max(
    state.elapsedSec,
    sys.data.balance.clock.daySec + 60,
  );
  state.phase = "night";
  rt.prepRemainingSec = 0;
  notice(events, "Night has fallen. Survive the waves.", "warn");
}

function stepCombat(
  state: RunState,
  sys: Systems,
  rt: EternalRunRuntime,
  dt: number,
  events: GameEvent[],
): void {
  rt.combatElapsedSec += dt;
  const t = rt.combatElapsedSec;
  rt.credits = Math.min(ETERNAL.maxCredits, rt.credits + creditRate(t) * dt);
  if (rt.loadoutMode === "standard" && t >= rt.nextSupplySec) {
    rt.nextSupplySec += ETERNAL.supplyIntervalSec;
    const previousPicks = rt.pendingPicks;
    let remainingGear = 0;
    for (const item of sys.data.itemList) {
      if (item.type === "equipment" && (state.inventory[item.id] ?? 0) <= 0)
        remainingGear++;
    }
    rt.pendingPicks = Math.min(previousPicks + 1, remainingGear);
    if (rt.pendingPicks > previousPicks) {
      const message =
        rt.pendingPicks === 1
          ? "Resupply ready: choose one piece of gear."
          : `Resupply ready: ${rt.pendingPicks} gear picks available.`;
      notice(events, message, "good");
    }
  }
  if (t >= rt.nextBossSec) {
    const name = spawnEternalBoss(state, sys, rt, events);
    rt.nextBossSec += name ? ETERNAL.bossIntervalSec : 1;
    if (name) {
      rt.bossWaveCount++;
      const title = name.replace(/ \([^()]+\)$/, "");
      notice(
        events,
        `Boss wave ${rt.bossWaveCount}: ${title} has arrived.`,
        "warn",
      );
    }
  }
  rt.spawnTimerSec -= dt;
  if (rt.spawnTimerSec > 0) return;
  rt.spawnTimerSec = spawnInterval(t);
  if (eternalEnemyCount(state) < sys.data.balance.limits.activeEnemies)
    spawnEternalWave(state, sys, rt, events);
}

/**
 * Eternal Mode director, called after the shared step each frame. Prep: countdown with a full
 * hero. Combat: credit-based spawns that quicken and strengthen over time, boss waves, kills.
 */
export function stepEternalDirector(
  state: RunState,
  sys: Systems,
  sec: number,
  events: GameEvent[],
): void {
  const rt = getEternalRuntime(state);
  if (!rt) return;
  // The shared step may report a kill and end the run in the same tick.
  countKills(state, rt, events);
  if (state.status !== "playing") return;
  const dt = clampStep(sec, sys.data.balance);
  if (rt.phase === "prep") {
    refillHero(state, sys);
    rt.prepRemainingSec = Math.max(0, rt.prepRemainingSec - dt);
    if (rt.prepRemainingSec <= 0) beginCombat(state, sys, rt, events);
    return;
  }
  stepCombat(state, sys, rt, dt, events);
}

function formatEternalClock(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  return `${String(m).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Read-only HUD/panel model of the eternal run; null for ordinary runs. */
function arenaBossStatus(state: RunState, sys: Systems): string {
  const bosses = Object.values(state.enemiesById).filter(
    (enemy) => enemy.spawnId === "eternal" && enemy.boss && enemy.hp > 0,
  );
  if (!bosses.length) return "";
  const name =
    bosses.length === 1
      ? (sys.data.enemies.get(bosses[0].enemyId)?.name ?? "Boss").replace(
          / \([^()]+\)$/,
          "",
        )
      : `${bosses.length} bosses`;
  return `. In the arena: ${name}.`;
}

export function buildEternalHud(
  state: RunState,
  sys: Systems,
): EternalHud | null {
  const rt = getEternalRuntime(state);
  if (!rt) return null;
  const prep = rt.phase === "prep";
  const prepLeft = Math.ceil(rt.prepRemainingSec);
  const bossIn = Math.max(0, rt.nextBossSec - rt.combatElapsedSec);
  const quotas = loadoutQuotas(state, sys);
  const tier = Math.floor(rt.combatElapsedSec / 60) + 1;
  const hpScale = eternalHpMultiplier(rt.combatElapsedSec);
  return {
    phase: rt.phase,
    prepRemainingSec: prepLeft,
    combatSec: rt.combatElapsedSec,
    kills: rt.kills,
    bossInSec: bossIn,
    bossWave: rt.bossWaveCount,
    loadoutMode: rt.loadoutMode,
    pendingPicks: rt.pendingPicks,
    clockText: prep
      ? "Preparing"
      : `Survived ${formatEternalClock(rt.combatElapsedSec)}  ·  Defeated ${rt.kills}`,
    threatText: prep
      ? "The fog is gathering"
      : `Threat ${tier}: enemy HP ×${hpScale.toFixed(2)}`,
    objective: prep
      ? `Choose your gear before combat (${prepLeft}s left).`
      : `Next boss wave in ${formatEternalClock(Math.ceil(bossIn))}${arenaBossStatus(state, sys)}`,
    options: loadoutOptions(state, sys),
    weaponQuota: quotas.weapon,
    gearQuota: quotas.gear,
  };
}
