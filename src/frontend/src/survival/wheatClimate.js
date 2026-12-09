/** Xirang softens the existing climate penalty only during winter. */
export function wheatClimateMultiplier(weatherMultiplier, stabilized, winter) {
  return stabilized && winter
    ? Math.max(weatherMultiplier, 0.75)
    : weatherMultiplier;
}
