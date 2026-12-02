import type { TENSION_PHASES } from "@/core/combatConstants";
import tuning from "@/data/tensionDirector.json";
import type { TorchStance } from "../world/torchStance";

/** @public Constants retained at the original combat module path. */
export { TENSION_PHASES } from "@/core/combatConstants";

export const TENSION = tuning;
export const TENSION_SCOUT_SPAWN = "tension_scout";
export const TENSION_PEAK_SPAWN = "tension_peak";
type TensionPhase = (typeof TENSION_PHASES)[number];
export type TensionSpawn = "scout" | "peak";

export interface TensionState {
  phase: TensionPhase;
  value: number;
  timerSec: number;
  peakIds: string[];
}

export function createTensionState(): TensionState {
  return { phase: "calm", value: 0, timerSec: 0, peakIds: [] };
}

/** Advances only simulation time and requests a spawn that the caller may decline. */
export function advanceTension(
  director: TensionState,
  dtSec: number,
  stance: TorchStance,
  night: boolean,
  exposed: boolean,
): TensionSpawn | undefined {
  if (dtSec <= 0 || director.phase === "peak") return;
  if (director.phase === "relief") {
    director.timerSec = Math.max(0, director.timerSec - dtSec);
    if (!director.timerSec) director.phase = "calm";
    return;
  }
  if (!night && director.phase === "build") {
    director.phase = "calm";
    director.value = Math.min(TENSION.calmThreshold, director.value);
    director.timerSec = 0;
  }
  if (!exposed) return;

  const gain = dtSec * TENSION.gainPerSec * TENSION.stanceMultiplier[stance];
  director.value = night
    ? Math.min(1, director.value + gain)
    : Math.min(
        TENSION.calmThreshold,
        director.value + gain * TENSION.daylightMultiplier,
      );
  if (!night || director.value < TENSION.calmThreshold) return;
  if (director.phase === "calm") {
    director.phase = "build";
    director.timerSec = TENSION.build.firstSpawnSec;
    return;
  }

  director.timerSec = Math.max(0, director.timerSec - dtSec);
  if (director.timerSec > 0) return;
  if (director.value >= 1) {
    director.timerSec = TENSION.peak.retrySec;
    return "peak";
  }
  const { slowIntervalSec, fastIntervalSec } = TENSION.build;
  const progress =
    (director.value - TENSION.calmThreshold) / (1 - TENSION.calmThreshold);
  director.timerSec =
    slowIntervalSec + (fastIntervalSec - slowIntervalSec) * progress;
  return "scout";
}

export function beginPeak(
  director: TensionState,
  ids: readonly string[],
): void {
  if (director.phase !== "build" || !ids.length) return;
  director.phase = "peak";
  director.timerSec = 0;
  director.peakIds = [...ids];
}

export function beginRelief(director: TensionState): void {
  director.phase = "relief";
  director.value = 0;
  director.timerSec = TENSION.reliefSec;
  director.peakIds = [];
}

/** Returns true exactly when a tracked defeat clears the peak encounter. */
export function recordPeakDefeat(director: TensionState, id: string): boolean {
  if (director.phase !== "peak") return false;
  const index = director.peakIds.indexOf(id);
  if (index < 0) return false;
  director.peakIds.splice(index, 1);
  if (director.peakIds.length) return false;
  beginRelief(director);
  return true;
}
