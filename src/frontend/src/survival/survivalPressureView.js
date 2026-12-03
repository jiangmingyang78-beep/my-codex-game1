import { survivalReadout } from "../core/survivalReadout.ts";
import { survivalPressureHud } from "./survivalPressure.js";

const last = new WeakMap();
export function paintSurvivalPressure($, survival, day) {
  const node = $("survivalCondition");
  const data = survivalReadout(survival.survivalCondition, survival.stock);
  const previous = last.get(node);
  if (previous?.tier !== data.tier)
    $("survivalMindLayer").dataset.sanityTier = data.tier;
  if (
    previous?.day !== day ||
    previous.raid !== survival.raid.day ||
    previous.peaceful !== survival.peacefulNight
  ) {
    const pressure = survivalPressureHud(survival, day);
    $("survivalSeason").textContent = pressure.season;
    $("survivalForecast").textContent = pressure.text;
  }
  if (
    previous?.wetness !== data.wetness ||
    previous?.temperature !== data.temperature ||
    previous?.sanity !== data.sanity
  ) {
    $("survivalVitals").textContent =
      `Wetness ${data.wetness}% · Temperature ${data.temperature}% · Sanity ${data.sanity}%`;
  }
  if (
    previous?.warmCharge !== data.warmCharge ||
    previous?.coldCharge !== data.coldCharge
  ) {
    $("thermalItems").textContent = [
      data.warmCharge !== null && `Warm Stone ${data.warmCharge}%`,
      data.coldCharge !== null && `Frost Crystal ${data.coldCharge}%`,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  last.set(node, {
    ...data,
    day,
    raid: survival.raid.day,
    peaceful: survival.peacefulNight,
  });
}
