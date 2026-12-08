import {
  type InkTuningParams,
  inkTuning,
  patchInkTuning,
  resetInkTuning,
} from "../../features/ink/view/lighting/inkTuning";
import { loadSurvivalTuning } from "../runtime/loadSurvivalTuning";

interface InkTuningApi {
  get: () => InkTuningParams;
  set: (patch: Partial<InkTuningParams>) => InkTuningParams;
  reset: () => InkTuningParams;
}

declare global {
  interface Window {
    __EMBERWOOD_INK_TUNING__?: InkTuningApi;
  }
}

/** In development Alt+Shift+R rereads spatial & ink tuning overrides without restarting. */
export async function loadWorldTuning(onChange?: () => void) {
  const url = `${import.meta.env.BASE_URL}survival-balance.json`;
  const tuning = await loadSurvivalTuning(undefined, url);
  if (import.meta.env.DEV) {
    window.__EMBERWOOD_INK_TUNING__ = {
      get: () => ({ ...inkTuning }),
      set: patchInkTuning,
      reset: resetInkTuning,
    };
    let generation = 0;
    const refresh = async (event: KeyboardEvent) => {
      if (
        event.repeat ||
        !event.altKey ||
        !event.shiftKey ||
        event.code !== "KeyR"
      )
        return;
      event.preventDefault();
      const current = ++generation;
      const next = await loadSurvivalTuning(undefined, url);
      if (current !== generation) return;
      for (const key of [
        "brightCost",
        "fireCost",
        "hearingTiles",
        "minSpawnRadius",
        "maxSpawnRadius",
        "despawnRadius",
      ] as const)
        tuning[key] = next[key];
      tuning.categoryCap = next.categoryCap;
      const extraInk = (next as { inkTuning?: Partial<InkTuningParams> })
        .inkTuning;
      if (extraInk) patchInkTuning(extraInk);
      onChange?.();
    };
    window.addEventListener("keydown", refresh);
    import.meta.hot?.dispose(() => {
      window.removeEventListener("keydown", refresh);
      window.__EMBERWOOD_INK_TUNING__ = undefined;
    });
  }
  return tuning;
}
