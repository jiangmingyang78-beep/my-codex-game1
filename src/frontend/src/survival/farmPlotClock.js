/** Advances soil and crop time under the same rules in play and sleep. */
export function tickFarmPlot(plot, dt, night, weather) {
  if (weather.autoWater) plot.water = Math.max(plot.water, 12);
  if (!plot.crop || plot.growth >= target) return;
  if (!night && plot.water > 0) {
    plot.growth = Math.min(
      target,
      plot.growth + dt * perSecond * weather.plantGrowthMult,
    );
  }
  if (!weather.autoWater) {
    plot.water = Math.max(0, plot.water - dt * (night ? 0.28 : 1));
  }
}
import config from "../data/survivalConfig.json";

const { target, perSecond } = config.wheatGrowth;

export function farmPlotGrowth(plot, night, weather) {
  const watered = weather.autoWater || plot.water > 0;
  const rate = !night && watered ? perSecond * weather.plantGrowthMult : 0;
  const remaining = Math.max(0, target - plot.growth);
  return {
    watered,
    rate,
    remaining,
    seconds: remaining === 0 ? 0 : rate ? remaining / rate : null,
  };
}
