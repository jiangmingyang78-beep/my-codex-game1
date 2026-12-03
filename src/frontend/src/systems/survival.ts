import { isDevGodMode } from "@/core/devFlags";
import { EVT, makeEvent } from "@/core/events";
import { getHero } from "@/core/gameData";
import {
  type SurvivalCondition,
  coldStressed,
  hungerPressure,
} from "@/core/survivalCouplingSystem";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { tickBuffs } from "./buffs";
import { inFireCircle } from "./campCircle";
import { difficultyModifiers } from "./combat/difficultyContracts";
import {
  type RiposteSource,
  postureDamageMultiplier,
  tryArmRiposteOnMitigate,
} from "./combat/riposte";
import { bucklerBlockCooldown, heroMaxHp, ownedStatBonus } from "./itemEffects";
import { isHeroDashInvulnerable } from "./movement";
import { COZY_HEARTH } from "./survivalTuning";
import { tickHeldTorch } from "./world/runLight";

/** In-memory timers; deliberately not part of RunState/snapshot. */
const restTimers = new WeakMap<RunState, number>();
const bucklerTimers = new WeakMap<RunState, number>();
const REST = { intervalSec: 7, minHunger: 50, hungerCost: 5 };

/** Remaining buckler cooldown in seconds (>= 0), or null when no buckler is owned. */
export function getBucklerCooldownSec(
  state: RunState,
  sys: Systems,
): number | null {
  if (bucklerBlockCooldown(sys.data, state.inventory) === null) return null;
  return Math.max(0, bucklerTimers.get(state) ?? 0);
}

/** Resets buckler cooldown to ready (used by DEV toolbar). */
export function resetBucklerCooldown(state: RunState): void {
  bucklerTimers.delete(state);
}

/** Applies damage unless the shared invulnerability window is active. Returns true when applied. */
export function damageHero(
  state: RunState,
  sys: Systems,
  amount: number,
  events: GameEvent[],
  cause: string,
  source?: RiposteSource,
): boolean {
  if (import.meta.env.DEV && isDevGodMode(state)) return false;
  const { hero } = state;
  if (state.status !== "playing" || amount <= 0) return false;
  if (isHeroDashInvulnerable(state)) {
    if (source)
      tryArmRiposteOnMitigate(state, "dash_iframe", events, source, sys);
    return false;
  }
  if (hero.invulnerableSec > 0) return false;
  const isEnvDamage =
    cause === "hunger" || cause === "darkness" || cause === "burn";
  if (!isEnvDamage) {
    const blockCooldown = bucklerBlockCooldown(sys.data, state.inventory);
    if (blockCooldown !== null && (bucklerTimers.get(state) ?? 0) <= 0) {
      bucklerTimers.set(state, blockCooldown);
      hero.invulnerableSec = 0.35;
      events.push(
        makeEvent(EVT.blocked, hero.x, hero.y, {
          targetId: "hero",
          source: cause,
          message: "The iron-crack shield is in the way of the attack!",
        }),
      );
      if (source)
        tryArmRiposteOnMitigate(state, "buckler_block", events, source, sys);
      return false;
    }
  }
  const reduction = isEnvDamage
    ? 0
    : ownedStatBonus(sys.data, state.inventory, "damageReduction");
  const finalAmount =
    (isEnvDamage ? amount : Math.max(1, amount - reduction)) *
    postureDamageMultiplier(state);
  hero.hp = Math.max(0, hero.hp - finalAmount);
  const fuelLoss = difficultyModifiers(state).fuelLossOnHit;
  if (!isEnvDamage && fuelLoss > 0)
    hero.light = Math.max(0, hero.light - fuelLoss);
  hero.invulnerableSec =
    sys.data.balance.stats.hp.damageImmunitySec +
    (getHero(sys.data, state.heroId).traits.immunityBonusSec ?? 0) +
    ownedStatBonus(sys.data, state.inventory, "immunityBonusSec");
  events.push(
    makeEvent(EVT.hit, hero.x, hero.y, {
      kind: "hurt",
      amount: finalAmount,
      cause,
      hp: hero.hp,
    }),
  );
  return true;
}

export function tickHeroTimers(state: RunState, sec: number): void {
  const { hero } = state;
  hero.invulnerableSec = Math.max(0, hero.invulnerableSec - sec);
  hero.attackCooldownSec = Math.max(0, hero.attackCooldownSec - sec);
  hero.attackAnimSec = Math.max(0, hero.attackAnimSec - sec);
  const rem = bucklerTimers.get(state);
  if (rem !== undefined && rem > 0) {
    bucklerTimers.set(state, Math.max(0, rem - sec));
  }
}

/** Gentle campfire rest: +1 hp every few seconds while warm and fed. */
function tickRest(
  state: RunState,
  sys: Systems,
  sec: number,
  events: GameEvent[],
): void {
  const { hero } = state;
  const healing = difficultyModifiers(state).campHealingMultiplier;
  const canRest =
    healing > 0 &&
    hero.inFire &&
    hero.hunger >= REST.minHunger &&
    hero.invulnerableSec <= 0 &&
    hero.hp < heroMaxHp(sys.data, state.inventory, state.heroId);
  if (!canRest) {
    restTimers.delete(state);
    return;
  }
  const timer = (restTimers.get(state) ?? 0) + sec;
  if (timer < REST.intervalSec) {
    restTimers.set(state, timer);
    return;
  }
  restTimers.set(state, timer - REST.intervalSec);
  hero.hp += healing;
  hero.hunger -= REST.hungerCost;
  events.push(
    makeEvent(EVT.notice, hero.x, hero.y, {
      message: "A little rest next to the bonfire, one point of life restored",
    }),
  );
}

/** Hunger, light and their zero-damage ticks. Does not advance the clock. */
export function tickSurvival(
  state: RunState,
  sys: Systems,
  sec: number,
  events: GameEvent[],
): void {
  const { hero } = state;
  const { stats } = sys.data.balance;
  const night = state.phase === "night";
  tickBuffs(state, sec);

  const perMinute = night
    ? stats.hunger.nightDrainPerMinute
    : stats.hunger.dayDrainPerMinute;
  hero.hunger = Math.max(
    0,
    hero.hunger -
      (perMinute / 60) *
        sec *
        hungerPressure(state.survivalCondition) *
        difficultyModifiers(state).hungerDrainMultiplier,
  );
  if (hero.hunger <= 0) {
    hero.hungerDamageSec += sec;
    if (hero.hungerDamageSec >= stats.hunger.zeroDamageIntervalSec) {
      // A blocked tick (immunity) retries next frame; the timer only resets on real damage.
      if (damageHero(state, sys, stats.hunger.zeroDamage, events, "hunger")) {
        hero.hungerDamageSec -= stats.hunger.zeroDamageIntervalSec;
      }
    }
  } else {
    hero.hungerDamageSec = 0;
  }

  hero.inFire = inFireCircle(state, sys, hero.x, hero.y);
  tickRest(state, sys, sec, events);
  tickHeldTorch(state, sys, sec, events, (damage) =>
    damageHero(state, sys, damage, events, "darkness"),
  );
}

export interface WinterNeeds {
  hunger: number;
  temperature: number;
  shivering: boolean;
  warmRestSec: number;
}

/** Archived survival worlds predate the optional temperature and rest values. */
export function readWinterNeeds(
  values: Partial<WinterNeeds>,
): Omit<WinterNeeds, "hunger"> {
  const { temperature = 100, shivering } = values;
  return {
    temperature: Number.isFinite(temperature)
      ? Math.max(0, Math.min(100, temperature))
      : 100,
    shivering: shivering === true,
    warmRestSec: 0,
  };
}

function recoverWarmth(needs: WinterNeeds): void {
  needs.temperature = Math.max(
    needs.temperature,
    COZY_HEARTH.recoveryTemperature,
  );
  needs.hunger = Math.max(needs.hunger, COZY_HEARTH.recoveryHunger);
  needs.shivering = false;
  needs.warmRestSec = 0;
}

export function useHotProvision(needs: WinterNeeds, cozyMode: boolean): void {
  if (cozyMode) recoverWarmth(needs);
}

export function winterMovementMultiplier(
  needs: WinterNeeds,
  cozyMode: boolean,
  sprint: boolean,
): number {
  if (!cozyMode) return 1;
  if (needs.shivering) return COZY_HEARTH.shiverSpeed;
  return sprint ? COZY_HEARTH.sprintSpeed : 1;
}

/** Returns whether the standard hunger-damage tick is due. */
export function tickWinterNeeds(
  needs: WinterNeeds,
  dt: number,
  {
    cozyMode,
    foodRate,
    coldRate,
    atHearth,
    condition,
  }: {
    cozyMode: boolean;
    foodRate: number;
    coldRate: number;
    atHearth: boolean;
    condition?: SurvivalCondition;
  },
): boolean {
  needs.hunger = Math.max(
    0,
    needs.hunger - dt * foodRate * hungerPressure(condition),
  );
  if (!cozyMode) {
    needs.hunger = Math.max(0, needs.hunger - dt * coldRate);
    return needs.hunger === 0;
  }

  if (condition) needs.temperature = condition.temperature;
  else if (coldRate > 0)
    needs.temperature = Math.max(
      0,
      needs.temperature - dt * coldRate * COZY_HEARTH.temperaturePerCold,
    );
  if (
    needs.hunger === 0 ||
    needs.temperature === 0 ||
    (condition && coldStressed(condition))
  )
    needs.shivering = true;
  if (atHearth && !condition)
    needs.temperature = Math.min(
      100,
      needs.temperature + dt * COZY_HEARTH.restingHeatPerSec,
    );
  needs.warmRestSec = needs.shivering && atHearth ? needs.warmRestSec + dt : 0;
  if (needs.warmRestSec >= COZY_HEARTH.recoverySec) {
    recoverWarmth(needs);
    if (condition)
      condition.temperature = Math.max(
        condition.temperature,
        COZY_HEARTH.recoveryTemperature,
      );
  }
  return false;
}
