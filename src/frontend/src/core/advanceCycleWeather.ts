import {
  type WeatherState,
  forceCycleWeather,
  tickWeather,
} from "@/systems/survival/weatherSystem";
import { climateForDay, scheduledWeather } from "./cyclePressureSystem";

/** Advances authored weather draws and holds a forecast disaster until its end. */
export function advanceCycleWeather(
  weather: WeatherState,
  dt: number,
  age: number,
  dayLength: number,
) {
  const day = Math.floor(age / dayLength) + 1;
  const { season, hazard } = climateForDay(day);
  const previous = weather.weatherId;
  if (hazard)
    forceCycleWeather(weather, hazard.weatherId, day * dayLength - age + dt);
  const event = tickWeather(weather, dt, day, undefined, {
    rain: season.rain,
    scheduled: scheduledWeather,
  });
  return (
    event ??
    (hazard && previous !== hazard.weatherId ? { name: hazard.name } : null)
  );
}
