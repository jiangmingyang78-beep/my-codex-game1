const COMBO_GAP_MS = 700;

/** Each event stream keeps its own clock and sequence. */
export function createHarvestCombo(maximum = Number.POSITIVE_INFINITY) {
  let last = Number.NEGATIVE_INFINITY;
  let index = 0;
  return {
    next(timeMs: number) {
      index = timeMs - last > COMBO_GAP_MS ? 0 : Math.min(maximum, index + 1);
      last = timeMs;
      return index;
    },
    reset() {
      last = Number.NEGATIVE_INFINITY;
      index = 0;
    },
  };
}
