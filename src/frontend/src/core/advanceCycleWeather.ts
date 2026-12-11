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
  rainWeight = 1,
) {
  const day = Math.floor(age / dayLength) + 1;
  const { season, hazard } = climateForDay(day);
  const previous = weather.weatherId;
  const clearHeld =
    weather.weatherId === "clear" && age < weather.clearUntilSec;
  if (clearHeld) weather.remainingSec = weather.clearUntilSec - age + dt;
  else if (hazard)
    forceCycleWeather(weather, hazard.weatherId, day * dayLength - age + dt);
  const event = tickWeather(
    weather,
    dt,
    day,
    undefined,
    weather.remainingSec > dt
      ? undefined
      : {
          rain: season.rain * rainWeight,
          scheduled: scheduledWeather,
        },
  );
  return (
    event ??
    (!clearHeld && hazard && previous !== hazard.weatherId
      ? { name: hazard.name }
      : null)
  );
}
