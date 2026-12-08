import {
  type SurvivalCondition,
  coldStressed,
  hungerPressure,
} from "@/core/survivalCouplingSystem";
import { COZY_HEARTH } from "../survivalTuning";

interface WinterNeeds {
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
