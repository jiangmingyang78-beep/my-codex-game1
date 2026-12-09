import config from "../data/survivalConfig.json";
import { ripeCrop } from "../systems/survival/plantSystem.ts";
import { wheatClimateMultiplier } from "./wheatClimate.js";

let { target, perSecond } = config.wheatGrowth;
export const refreshFarmClock = import.meta.env.DEV
  ? () => {
      ({ target, perSecond } = config.wheatGrowth);
    }
  : undefined;

/** Advances soil and crop time under the same rules in play and sleep. */
export function tickFarmPlot(
  plot,
  dt,
  night,
  weather,
  localGrowth = 1,
  stabilized = false,
  winter = false,
) {
  if (weather.autoWater) plot.water = Math.max(plot.water, 12);
  if (!plot.crop || ripeCrop(plot)) return;
  if (!night && plot.water > 0) {
    plot.growth = Math.min(
      target,
      plot.growth +
        dt *
          perSecond *
          localGrowth *
          wheatClimateMultiplier(weather.plantGrowthMult, stabilized, winter),
    );
  }
  if (!weather.autoWater) {
    plot.water = Math.max(
      0,
      plot.water - dt * (night ? 0.28 : 1) * (stabilized ? 0.5 : 1),
    );
  }
}
export const farmPlotProgress = (plot) =>
  Math.floor((plot.growth / target) * 100);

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
