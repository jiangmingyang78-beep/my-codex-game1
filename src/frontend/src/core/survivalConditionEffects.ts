import rules from "@/data/survival_balance.json";
import type { SurvivalCondition } from "./survivalCouplingSystem";

const { limits, wetness, sanity } = rules;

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
