import { loadSurvivalTuning } from "../runtime/loadSurvivalTuning";

/** In development Alt+Shift+R rereads spatial rules from the same JSON override in all modes. */
export async function loadWorldTuning(onChange?: () => void) {
  const url = `${import.meta.env.BASE_URL}survival-balance.json`;
  const tuning = await loadSurvivalTuning(undefined, url);
  if (import.meta.env.DEV) {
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
      onChange?.();
    };
    window.addEventListener("keydown", refresh);
    import.meta.hot?.dispose(() =>
      window.removeEventListener("keydown", refresh),
    );
  }
  return tuning;
}
