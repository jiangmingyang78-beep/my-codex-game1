import { advanceCycleWeather } from "../core/advanceCycleWeather.ts";
import { climateForDay } from "../core/cyclePressureSystem.ts";
import { burnDiya, rainWeightForDay } from "../systems/myth/mythEquipment.ts";
import { hasXirang } from "../systems/myth/ritualFacilities.ts";
import {
  campProjectEffects,
  tickHearth,
} from "../systems/survival/campProjects.ts";
import {
  insideSurvivalCamp as insideCamp,
  survivalCellCoordinates,
} from "../systems/survival/survivalBiomes.ts";
import { getWeatherModifiers } from "../systems/survival/weatherSystem.ts";
import { MAX_HP } from "./config.js";
import { tickFarmPlot } from "./farmPlotClock.js";
import { tickSurvivalAutomation } from "./survivalAutomation.js";

export function restUntilDawn(deps, links, cell, at) {
  const {
    $,
    getState,
    tuning,
    recipes,
    DAY_SECONDS,
    setWeatherMods,
    setDayTime,
    setEmberBrazierTime,
    invalidateHeatSources,
    survivalElementStep,
    advanceSleepingCondition,
    updateTime,
    beginWinterDay,
    renderHud,
    campProjectDone,
  } = deps;
  const { survival, player, dailyClock, dayTime, weatherState } = getState();
  if (dayTime < dailyClock.nightStart) {
    const seconds = Math.ceil(dailyClock.nightStart - dayTime);
    links.say(`You can sleep when night begins in ${seconds} s.`, "denied");
    return false;
  }
  if (
    !survival.peacefulNight &&
    survival.raid.day === dailyClock.day &&
    ["waiting", "active"].includes(survival.raid.stage)
  ) {
    links.say(
      survival.raid.stage === "active"
        ? "Raid in progress. Defeat the raiders before sleeping."
        : "A raid is due tonight. Wait until it ends before sleeping.",
      "denied",
    );
    return false;
  }
  const rest = DAY_SECONDS - dayTime;
  const savedHunger =
    insideCamp(cell.x, cell.y) && campProjectDone("restCorner")
      ? campProjectEffects.restHungerSaved
      : 0;
  // Resolve fuel, weather and the furnace during the skipped night as in play.
  let sleeping = rest;
  const sleepStart = survival.age;
  const season = climateForDay(dailyClock.day).season;
  const plots = Object.entries(survival.plots).map(([key, plot]) => ({
    plot,
    stabilized: hasXirang(survival.myth, ...survivalCellCoordinates(key)),
  }));
  let latestMods = getState().weatherMods;
  while (sleeping > 0) {
    const step = Math.min(sleeping, 1);
    const before = sleepStart + rest - sleeping;
    advanceCycleWeather(
      weatherState,
      step,
      before,
      DAY_SECONDS,
      rainWeightForDay(survival.myth, dailyClock.day),
    );
    burnDiya(survival, step);
    latestMods = getWeatherModifiers(weatherState, season.growth);
    setWeatherMods(latestMods);
    survivalElementStep(step, false, true);
    tickHearth(
      survival,
      step,
      latestMods.fireDrainMult,
      tuning.fuelConsumptionMultiplier,
      true,
    );
    tickSurvivalAutomation(survival, recipes, step);
    advanceSleepingCondition?.(step, before, at);
    for (const { plot, stabilized } of plots)
      tickFarmPlot(plot, step, true, latestMods, 1, stabilized);
    sleeping -= step;
  }
  invalidateHeatSources();
  $("weatherLabel").textContent = latestMods.name;
  survival.age = dailyClock.day * DAY_SECONDS;
  setDayTime(0);
  const reward = beginWinterDay();
  advanceSleepingCondition?.(0, sleepStart, at);
  setEmberBrazierTime(0);
  const hpBefore = player.hp;
  const fullnessBefore = Math.ceil(survival.hunger);
  player.hp = Math.min(MAX_HP, player.hp + 2);
  survival.hunger = Math.max(1, survival.hunger - (10 - savedHunger));
  for (const animal of survival.animals) links.progressAnimal(animal, rest);
  updateTime();
  renderHud();
  const health = player.hp - hpBefore;
  const fullness = Math.ceil(survival.hunger) - fullnessBefore;
  const visibleGain = Number(health.toFixed(2));
  const healthText =
    health === 0
      ? "Health already full"
      : visibleGain === 0
        ? `Health ${health > 0 ? "gain" : "loss"} <0.01`
        : `Health ${visibleGain > 0 ? "+" : "−"}${Math.abs(visibleGain)}`;
  const receipt = `Slept until dawn. ${healthText} · Fullness ${fullness < 0 ? `−${-fullness}` : fullness}.`;
  links.say(reward ? `${receipt} ${reward}` : receipt, "heal");
  return true;
}
