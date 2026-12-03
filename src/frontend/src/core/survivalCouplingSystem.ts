import rules from "@/data/survival_balance.json";
import { EVT, makeEvent } from "./events";
import { isRecord } from "./saveMigration";
import type { GameEvent } from "./types";

const { limits, wetness, sanity, thermal } = rules;
const clamp = (v: number, min = 0, max = limits.max) =>
  Math.max(min, Math.min(max, v));

export interface SurvivalCondition {
  wetness: number;
  temperature: number;
  sanity: number;
  warmCharge: number;
  coldCharge: number;
  tier: number;
}

export interface SurvivalExposure {
  air: number;
  groundMoisture: number;
  rain: number;
  hunger?: number;
  submerged?: boolean;
  heat: number;
  dark: boolean;
  elite: boolean;
  protected?: boolean;
  shelter?: boolean;
  sanityRecovery?: number;
  sanityStrainMultiplier?: number;
}

type Position = { x: number; y: number };
type Inventory = Readonly<Record<string, number>>;

export const thermalItems = {
  warm: thermal.warmItem,
  cold: thermal.coldItem,
} as const;

export function readSurvivalCondition(raw?: unknown): SurvivalCondition {
  const saved = isRecord(raw) ? raw : {};
  const read = (key: string, fallback: number, max = limits.max) => {
    const n = saved[key];
    return typeof n === "number" && Number.isFinite(n)
      ? clamp(n, 0, max)
      : fallback;
  };
  const mental = read("sanity", limits.max);
  return {
    wetness: read("wetness", 0),
    temperature: read("temperature", limits.comfort),
    sanity: mental,
    warmCharge: read("warmCharge", 0, thermal.chargeMax),
    coldCharge: read("coldCharge", 0, thermal.chargeMax),
    tier: stressTier(
      mental,
      Math.floor(read("tier", 0, sanity.thresholds.length)),
    ),
  };
}

function stressTier(value: number, previous: number): number {
  let tier = 0;
  for (const [i, threshold] of sanity.thresholds.entries()) {
    if (value < threshold + (previous > i ? sanity.hysteresis : 0)) tier++;
  }
  return tier;
}

function heatFromCarriedItems(
  state: SurvivalCondition,
  inventory: Inventory,
  air: number,
  heat: number,
  dt: number,
): number {
  if (!inventory[thermal.warmItem]) state.warmCharge = 0;
  else if (heat > 0)
    state.warmCharge = clamp(
      state.warmCharge + heat * thermal.warmChargePerSec * dt,
      0,
      thermal.chargeMax,
    );
  if (!inventory[thermal.coldItem]) state.coldCharge = 0;
  else if (air < thermal.coldChargeBelow)
    state.coldCharge = clamp(
      state.coldCharge + thermal.coldChargePerSec * dt,
      0,
      thermal.chargeMax,
    );

  if (dt === 0) return 0;
  if (
    state.temperature < limits.comfort &&
    air < limits.neutralAir &&
    heat === 0
  ) {
    const released = Math.min(state.warmCharge, thermal.releasePerSec * dt);
    state.warmCharge -= released;
    return (thermal.exchangeBonus * released) / (thermal.releasePerSec * dt);
  }
  if (state.temperature > limits.comfort && air > limits.neutralAir) {
    const released = Math.min(state.coldCharge, thermal.releasePerSec * dt);
    state.coldCharge -= released;
    return (-thermal.exchangeBonus * released) / (thermal.releasePerSec * dt);
  }
  return 0;
}

function updateTier(
  state: SurvivalCondition,
  at: Position,
  events: GameEvent[],
) {
  const next = stressTier(state.sanity, state.tier);
  if (next === state.tier) return;
  const falling = next > state.tier;
  state.tier = next;
  events.push(
    makeEvent(EVT.survivalStress, at.x, at.y, {
      tier: next,
      ...(falling && { cue: sanity.whisperCue }),
    }),
  );
}

export function advanceSurvivalCondition(
  state: SurvivalCondition,
  exposure: SurvivalExposure,
  inventory: Inventory,
  dt: number,
  at: Position,
  events: GameEvent[],
): void {
  if (!Number.isFinite(dt) || dt <= 0) return;
  const heat = clamp(exposure.heat, 0, 1);
  const air = exposure.air;
  const soaked = exposure.submerged
    ? 1
    : clamp(
        (exposure.groundMoisture - wetness.soilThreshold) /
          (1 - wetness.soilThreshold),
        0,
        1,
      );
  const incoming =
    (exposure.shelter ? 0 : exposure.rain) * wetness.rainPerSec +
    soaked * wetness.groundPerSec;
  state.wetness = clamp(
    state.wetness +
      dt * (incoming - wetness.dryPerSec - heat * wetness.fireDryPerSec),
  );
  const damp = state.wetness / limits.max;
  const charge = heatFromCarriedItems(state, inventory, air, heat, dt);
  const cold = Math.max(0, (limits.neutralAir - air) / limits.neutralAir);
  const ambientTarget =
    limits.comfort +
    (air - limits.neutralAir) * limits.airToBody +
    charge +
    (exposure.protected ? limits.protectedBoost : 0) -
    wetness.coldTargetLoss * damp * Math.min(1, cold) * (1 - heat);
  const target = clamp(
    ambientTarget +
      Math.min(
        heat * limits.heatBoost,
        Math.max(0, limits.safeHeatTarget - ambientTarget),
      ),
  );
  const rate =
    target < state.temperature
      ? rules.temperature.exchangePerSec *
        (1 + wetness.coolingMultiplier * damp)
      : rules.temperature.exchangePerSec +
        heat * rules.temperature.fireExchangePerSec;
  state.temperature = clamp(
    state.temperature +
      (target - state.temperature) * (1 - Math.exp(-rate * dt)),
  );

  let strain = exposure.dark ? sanity.darkPerSec : -sanity.dayRecovery;
  if (state.wetness > sanity.wetThreshold) strain += sanity.wetPerSec;
  if (exposure.elite) strain += sanity.elitePerSec;
  if (exposure.hunger !== undefined && exposure.hunger < sanity.lowHungerAt)
    strain += sanity.lowHungerPerSec;
  state.sanity = clamp(
    state.sanity +
      dt *
        (heat * sanity.fireRecovery +
          (exposure.sanityRecovery ?? 0) -
          (strain > 0
            ? strain * (exposure.sanityStrainMultiplier ?? 1)
            : strain)),
  );
  updateTier(state, at, events);
}

export function canRestoreSanity(
  state: SurvivalCondition | undefined,
  item: string,
): boolean {
  return Boolean(
    state && state.sanity < limits.max && Object.hasOwn(sanity.foods, item),
  );
}

export function restoreFoodSanity(
  state: SurvivalCondition | undefined,
  item: string,
  at: Position,
  events: GameEvent[],
): number {
  if (!state || !canRestoreSanity(state, item)) return 0;
  const before = state.sanity;
  state.sanity = clamp(
    state.sanity + (sanity.foods as Readonly<Record<string, number>>)[item],
  );
  updateTier(state, at, events);
  return state.sanity - before;
}

export function restoreBodyWarmth(
  state: SurvivalCondition,
  temperature: number,
): void {
  state.temperature = Math.max(state.temperature, clamp(temperature));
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
  return swing ? 1 + (clamp(rng(), 0, 1) * 2 - 1) * swing : 1;
}
