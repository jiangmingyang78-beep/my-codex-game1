import { checkpointMemory } from "@/core/checkpointMemory";
import { isDevGodMode } from "@/core/devFlags";
import { EVT, makeEvent } from "@/core/events";
import { ATTR } from "@/core/features/attributes";
import { simFeatures } from "@/core/features/featureRegistry";
import { getHero } from "@/core/gameData";
import { hungerPressure } from "@/core/survivalCouplingSystem";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { absorbInkHit } from "@/features/ink/sim/inkCounter";
import { getInkState } from "@/features/ink/sim/inkPolarity";
import { inkResonance } from "@/features/ink/sim/inkResonance";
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
import { tickHeldTorch } from "./world/runLight";

export {
  readWinterNeeds,
  tickWinterNeeds,
  useHotProvision,
  winterMovementMultiplier,
} from "./survival/winterNeeds";

/** In-memory timers; deliberately not part of RunState/snapshot. */
const restTimers = checkpointMemory<RunState, number>();
const bucklerTimers = checkpointMemory<RunState, number>();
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
  if ((import.meta.env.DEV || import.meta.env.SSR) && isDevGodMode(state))
    return false;
  const { hero } = state;
  if (state.status !== "playing" || amount <= 0) return false;
  const polarity = source?.inkPolarity;
  const perfectPending =
    polarity &&
    getInkState(state).stage === 4 &&
    inkResonance(state).invertSec > 0;
  let inkMultiplier = perfectPending
    ? absorbInkHit(state, sys, polarity, 1, events, true)
    : 1;
  if (inkMultiplier === 0) return false;
  if (isHeroDashInvulnerable(state)) {
    if (source)
      tryArmRiposteOnMitigate(state, "dash_iframe", events, source, sys);
    return false;
  }
  if (hero.invulnerableSec > 0) return false;
  if (simFeatures.blocksDamage(state, cause)) return false;
  const isEnvDamage =
    cause === "hunger" ||
    cause === "darkness" ||
    cause === "burn" ||
    simFeatures.isEnvironmentalDamage(cause);
  if (polarity && !isEnvDamage && !perfectPending)
    inkMultiplier = absorbInkHit(state, sys, polarity, 1, events);
  if (inkMultiplier === 0) return false;
  if (!isEnvDamage && inkMultiplier === 1) {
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
    postureDamageMultiplier(state) *
    inkMultiplier;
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
  const maxHp = simFeatures.modify(
    state,
    ATTR.maxHp,
    heroMaxHp(sys.data, state.inventory, state.heroId),
  );
  const canRest =
    healing > 0 &&
    hero.inFire &&
    simFeatures.modify(state, ATTR.warmFire, 1) > 0 &&
    simFeatures.modify(state, ATTR.regen, 1, sys) > 0 &&
    hero.hunger >= REST.minHunger &&
    hero.invulnerableSec <= 0 &&
    hero.hp < maxHp;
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
  const before = hero.hp;
  hero.hp = Math.min(maxHp, before + healing);
  hero.hunger -= REST.hungerCost;
  const restored = hero.hp - before;
  const amount =
    restored < 0.01 ? "less than 0.01" : Number(restored.toFixed(2));
  events.push(
    makeEvent(EVT.notice, hero.x, hero.y, {
      message: `Campfire rest: restored ${amount} Health, spent ${REST.hungerCost} Fullness.`,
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
        difficultyModifiers(state).hungerDrainMultiplier *
        simFeatures.modify(state, ATTR.hunger, 1),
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
  tickHeldTorch(
    state,
    sys,
    sec,
    events,
    (damage) => damageHero(state, sys, damage, events, "darkness"),
    simFeatures.modify(state, ATTR.torch, 1),
  );
  simFeatures.tick(state, sys, sec, events, (amt, cause) =>
    damageHero(state, sys, amt, events, cause),
  );
}
