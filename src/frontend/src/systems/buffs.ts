import type { ChemistryActor } from "@/core/chemistryStatus";
import { getHero } from "@/core/gameData";
import type { RunState, Systems } from "@/core/types";

import { emberBoonModifiers } from "./combat/emberBoons";

export function restoreTorchFuel(
  state: RunState,
  sys: Systems,
  fuel: number,
): void {
  state.hero.light = Math.min(
    sys.data.balance.stats.light.max,
    state.hero.light + fuel,
  );
}

export function grantEliteBoonBuff(state: RunState, sys: Systems): void {
  const { eliteFuel, eliteAttackSpeed, eliteHasteSec } = emberBoonModifiers(
    state,
    sys.data.emberBoons,
  );
  if (eliteFuel) restoreTorchFuel(state, sys, eliteFuel);
  if (eliteHasteSec && eliteAttackSpeed) {
    state.buffs.ember_boon_elite = {
      effect: "attack_speed_multiplier",
      multiplier: 1 + eliteAttackSpeed,
      remainingSec: eliteHasteSec,
    };
  }
}

export function attackSpeedMultiplier(state: RunState): number {
  let multiplier = 1;
  for (const buff of Object.values(state.buffs))
    if (buff.effect === "attack_speed_multiplier")
      multiplier *= buff.multiplier;
  return multiplier;
}

export function setNightLightBuff(
  state: RunState,
  sourceId: string,
  multiplier: number,
  durationSec: number,
): void {
  // Re-use refreshes the duration instead of stacking a second copy.
  state.buffs[sourceId] = {
    effect: "night_light_drain_multiplier",
    multiplier,
    remainingSec: durationSec,
  };
}

export function tickBuffs(state: RunState, sec: number): void {
  for (const key in state.buffs) {
    const buff = state.buffs[key];
    buff.remainingSec -= sec;
    if (buff.remainingSec <= 0) delete state.buffs[key];
  }
}

/**
 * Night light drain multiplier: owned equipment (lantern) and timed buffs (warm stew)
 * multiply together, e.g. 0.5 x 0.75 = 0.375.
 */
export function lightDrainMultiplier(state: RunState, sys: Systems): number {
  let m = getHero(sys.data, state.heroId).traits.lightDrainMult ?? 1;
  for (const item of sys.data.itemList) {
    if ((state.inventory[item.id] ?? 0) <= 0) continue;
    for (const effect of item.effects) {
      if (
        effect.trigger === "owned" &&
        effect.type === "night_light_drain_multiplier"
      )
        m *= effect.multiplier;
    }
  }
  for (const key in state.buffs) {
    const buff = state.buffs[key];
    if (buff.effect === "night_light_drain_multiplier") m *= buff.multiplier;
  }
  return m;
}

export interface ThermalActor extends ChemistryActor {
  hp: number;
  thermal?: {
    burnUntil: number;
    chillUntil: number;
    chill: number;
    burnCharge: number;
  };
}
export interface ElementResistance {
  burn?: number;
  chill?: number;
}
export function chillSpeed(actor: ThermalActor, time: number) {
  return actor.thermal && actor.thermal.chillUntil > time
    ? 1 - actor.thermal.chill
    : 1;
}

function thermalStatus(actor: ThermalActor) {
  actor.thermal ??= {
    burnUntil: 0,
    chillUntil: 0,
    chill: 0,
    burnCharge: 0,
  };
  return actor.thermal;
}

export function applyBurn(
  actor: ThermalActor,
  time: number,
  sec: number,
  resist?: ElementResistance,
) {
  if ((resist?.burn ?? 0) >= 1) return false;
  const status = thermalStatus(actor);
  status.burnUntil = Math.max(status.burnUntil, time + sec);
  return true;
}

export function applyChill(
  actor: ThermalActor,
  time: number,
  sec: number,
  slow: number,
  resist?: ElementResistance,
) {
  const strength = slow * (1 - (resist?.chill ?? 0));
  if (strength <= 0) return;
  const status = thermalStatus(actor);
  if (status.chillUntil <= time || strength >= status.chill) {
    status.chillUntil =
      status.chillUntil > time
        ? Math.max(status.chillUntil, time + sec)
        : time + sec;
    status.chill = strength;
  }
}

/** One fixed exposure step; fractional resistance affects burn frequency, never fractional HP. */
export function tickExposure<T extends ThermalActor>(
  actor: T,
  time: number,
  dt: number,
  tile: { burning: number; frostZone: number } | undefined,
  resist: ElementResistance | undefined,
  damage: (actor: T) => void,
) {
  if (tile?.burning) applyBurn(actor, time, 1.25, resist);
  if (tile?.frostZone) applyChill(actor, time, 1, 0.35, resist);
  const status = actor.thermal;
  if (!status) return;
  if (time < status.burnUntil) {
    status.burnCharge += dt * (1 - (resist?.burn ?? 0));
    if (status.burnCharge >= 1) {
      status.burnCharge -= 1;
      damage(actor);
    }
  } else status.burnCharge = 0;
  if (time >= status.burnUntil && time >= status.chillUntil)
    actor.thermal = undefined;
}
