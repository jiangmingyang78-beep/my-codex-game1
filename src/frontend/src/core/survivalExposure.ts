import rules from "@/data/survival_balance.json";
import type { SurvivalCondition } from "./survivalCouplingSystem";

const { limits, wetness, sanity, thermal } = rules;
const clampCharge = (value: number, max: number) =>
  Math.max(0, Math.min(max, value));
type Position = { x: number; y: number };
type HeatSource = Position & { radius: number; strength?: number };

export function thermalFalloff(position: Position, source: HeatSource): number {
  if (!(source.radius > 0)) return 0;
  return (
    warmthAt(position, source.x, source.y, source.radius) *
    (source.strength ?? 1)
  );
}

export function warmthAt(
  position: Position,
  x: number,
  y: number,
  radius: number,
): number {
  if (!(radius > 0)) return 0;
  const distance = Math.hypot(x - position.x, y - position.y);
  return Math.max(0, 1 - distance / radius);
}

export function heatAt(
  position: Position,
  sources: Iterable<HeatSource>,
): number {
  let heat = 0;
  for (const source of sources)
    heat = Math.max(heat, thermalFalloff(position, source));
  return Math.min(1, heat);
}

export function effectiveAir(
  base: number,
  ground: number,
  night: boolean,
  coldWeather: number,
): number {
  return (
    base +
    (ground - base) * limits.groundInfluence -
    (night ? limits.nightAirLoss : 0) -
    coldWeather * limits.weatherAirLoss
  );
}

export function isPitchDark(
  night: boolean,
  sky: number,
  block: number,
): boolean {
  return night && sky <= sanity.darkSky && block <= 0;
}

export function hasNearbyElite<T extends Position & { hp: number }>(
  position: Position,
  enemies: Iterable<T> | Readonly<Record<string, T>>,
  tile: number,
  elite: (enemy: T) => boolean,
  ids?: readonly string[],
): boolean {
  const range = (sanity.eliteRangeTiles * tile) ** 2;
  if (!(Symbol.iterator in enemies)) {
    if (ids) {
      for (let i = 0; i < ids.length; i++) {
        const enemy = enemies[ids[i]];
        if (
          enemy.hp > 0 &&
          elite(enemy) &&
          (enemy.x - position.x) ** 2 + (enemy.y - position.y) ** 2 <= range
        )
          return true;
      }
      return false;
    }
    for (const id in enemies) {
      const enemy = enemies[id];
      if (
        enemy.hp > 0 &&
        elite(enemy) &&
        Object.hasOwn(enemies, id) &&
        (enemy.x - position.x) ** 2 + (enemy.y - position.y) ** 2 <= range
      )
        return true;
    }
    return false;
  }
  for (const enemy of enemies) {
    if (
      enemy.hp > 0 &&
      (enemy.x - position.x) ** 2 + (enemy.y - position.y) ** 2 <= range &&
      elite(enemy)
    )
      return true;
  }
  return false;
}

export function restoreBodyWarmth(
  state: SurvivalCondition,
  temperature: number,
): void {
  state.temperature = Math.max(
    state.temperature,
    Math.max(0, Math.min(limits.max, temperature)),
  );
}

export function wetWorkMultiplier(state?: SurvivalCondition): number {
  return 1 + ((state?.wetness ?? 0) / limits.max) * wetness.toolSlowdown;
}

export const coldStressed = (state: SurvivalCondition): boolean =>
  state.temperature < limits.coldStress;
export const shelteredByHeat = (heat: number): boolean =>
  heat >= sanity.shelterHeat;

export function temperatureComfort(state?: SurvivalCondition): number {
  if (
    !state ||
    (state.temperature >= limits.coldStress &&
      state.temperature <= limits.heatStress)
  )
    return 1;
  return 1 - rules.temperature.movementPenalty;
}

export const hungerPressure = (state?: SurvivalCondition): number =>
  temperatureComfort(state) < 1 ? rules.temperature.hungerStressMultiplier : 1;

export function combatFocus(
  state: SurvivalCondition | undefined,
  rng: () => number,
): number {
  const swing = sanity.damageSeverity[state?.tier ?? 0];
  return swing ? 1 + (Math.max(0, Math.min(1, rng())) * 2 - 1) * swing : 1;
}

export function heatFromCarriedItems(
  state: { temperature: number; warmCharge: number; coldCharge: number },
  inventory: Readonly<Record<string, number>>,
  air: number,
  heat: number,
  dt: number,
  coldChargeRate: number,
): number {
  if (!inventory[thermal.warmItem]) state.warmCharge = 0;
  else if (heat > 0)
    state.warmCharge = clampCharge(
      state.warmCharge + heat * thermal.warmChargePerSec * dt,
      thermal.chargeMax,
    );
  const coldRate =
    air < thermal.coldChargeBelow
      ? Math.max(coldChargeRate, thermal.coldChargePerSec)
      : coldChargeRate;
  if (!inventory[thermal.coldItem]) state.coldCharge = 0;
  else if (coldRate > 0)
    state.coldCharge = clampCharge(
      state.coldCharge + coldRate * dt,
      thermal.chargeMax,
    );
  if (
    state.temperature < limits.comfort &&
    air < limits.neutralAir &&
    heat === 0
  ) {
    const released = Math.min(state.warmCharge, thermal.releasePerSec * dt);
    state.warmCharge -= released;
    return (thermal.exchangeBonus * released) / (thermal.releasePerSec * dt);
  }
  if (
    !coldChargeRate &&
    state.temperature > limits.comfort &&
    air > limits.neutralAir
  ) {
    const released = Math.min(state.coldCharge, thermal.releasePerSec * dt);
    state.coldCharge -= released;
    return (-thermal.exchangeBonus * released) / (thermal.releasePerSec * dt);
  }
  return 0;
}
