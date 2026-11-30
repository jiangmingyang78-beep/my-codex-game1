/** Advances soil and crop time under the same rules in play and sleep. */
export function tickFarmPlot(plot, dt, night, weather) {
  if (weather.autoWater) plot.water = Math.max(plot.water, 12);
  if (!plot.crop || plot.growth >= 24) return;
  if (!night && plot.water > 0) {
    plot.growth = Math.min(
      24,
      plot.growth + dt * 1.32 * weather.plantGrowthMult,
    );
  }
  if (!weather.autoWater) {
    plot.water = Math.max(0, plot.water - dt * (night ? 0.28 : 1));
  }
}
