import balance from "@/data/balance.json";
import { resolveSurvivalTuning } from "./survivalOverrides";
export const resourceRoll = (roll: number, density: number) =>
  density > 0 ? roll / density : Number.POSITIVE_INFINITY;
type Stock = Record<string, number>;
export function scaledStock(stock: Stock, multiplier: number): Stock {
  return Object.fromEntries(
    Object.entries(stock).map(([k, v]) => [k, Math.floor(v * multiplier)]),
  );
}
export function nightWaves(day: number, frequency: number): number {
  return Math.floor(day * frequency) - Math.floor((day - 1) * frequency);
}
export function waveSlot(
  age: number,
  dusk: number,
  length: number,
  count: number,
) {
  return Math.floor(((age - dusk) * count) / length);
}

export async function loadSurvivalTuning(
  request?: typeof fetch,
  url = "/survival-balance.json",
) {
  try {
    const response = await (request ?? globalThis.fetch)(url, {
      cache: "no-store",
    });
    if (response.ok)
      return resolveSurvivalTuning(balance.survival, await response.json());
  } catch {
    // Offline, malformed or invalid overrides use the complete built-in profile.
  }
  return { ...balance.survival };
}

export interface SurvivalComfortSettings {
  cozyMode: boolean;
  peacefulNight: boolean;
}

export const SURVIVAL_PRESETS = {
  standard: { cozyMode: false, peacefulNight: false },
  cozy: { cozyMode: true, peacefulNight: true },
} satisfies Record<string, SurvivalComfortSettings>;

export function readSurvivalComfort(
  settings?: Partial<SurvivalComfortSettings>,
): SurvivalComfortSettings {
  return {
    cozyMode: settings?.cozyMode === true,
    peacefulNight: settings?.peacefulNight === true,
  };
}

export const COZY_HEARTH = {
  shiverSpeed: 0.7,
  sprintSpeed: 1.3,
  recoverySec: 2,
  temperaturePerCold: 5,
  restingHeatPerSec: 22,
  recoveryTemperature: 35,
  recoveryHunger: 15,
} as const;
