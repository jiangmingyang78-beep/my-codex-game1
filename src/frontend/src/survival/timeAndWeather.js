import { bundleMilestones } from "../core/bundleMilestoneSystem.ts";
import { drawWinterDial } from "../game/world/SnowClockArt.ts";
import { repairCampFacilities } from "../systems/survival/facilities.ts";
import {
  RAID_DIRECTIONS,
  dawnAsh,
  finishRaid,
  raidForecast,
  scheduleRaid,
} from "../systems/survival/nightForecast.ts";
import {
  raidRules,
  winterDay,
  winterPhase,
} from "../systems/survival/rhythm.js";
import {
  CLOCK_STEP_MINUTES,
  point,
  raidAdvice,
  raidWeakness,
} from "./config.js";

import { createLightAt } from "./lightInterpolation.js";

const phaseLabels = { day: "Day", dusk: "Dusk", night: "Long night" };
const twoDigits = (value) => String(value).padStart(2, "0");
const setIfChanged = (element, key, value) => {
  if (element[key] !== value) element[key] = value;
};
const countLivingRaiders = (enemies) => {
  let count = 0;
  for (const enemy of enemies) {
    if (enemy?.raid && enemy.hp > 0) count++;
  }
  return count;
};

export function createTimeAndWeather({
  $,
  ctx,
  rates,
  tuning,
  getState,
  setDailyClock,
  setLighting,
  setMessage,
  playFeedback,
  approaches,
  inView,
  inBeaconProtection,
  clearNightThreats,
  clearRaidPaths,
  refreshFacilityCoverage,
  showEncounterToast,
}) {
  const DAY_SECONDS = rates.daySec + rates.nightSec;

  function syncDailyClock() {
    const { survival, weatherMods } = getState();
    const day = Math.floor(survival.age / DAY_SECONDS) + 1;
    if (
      survival.winterDay !== day ||
      !Number.isFinite(survival.dawnWeatherShift)
    ) {
      survival.winterDay = day;
      survival.dawnWeatherShift = weatherMods.winterShift;
    }
    setDailyClock(
      winterDay(day, rates.daySec, rates.nightSec, survival.dawnWeatherShift),
    );
  }

  const lightAt = createLightAt(DAY_SECONDS, () => getState().dailyClock);

  function updateTime() {
    const { dailyClock, dayTime } = getState();
    setLighting(lightAt(dayTime));
    const elapsedMinutes =
      Math.floor(((dayTime / DAY_SECONDS) * 1440) / CLOCK_STEP_MINUTES) *
      CLOCK_STEP_MINUTES;
    const minutes = (360 + elapsedMinutes) % 1440;
    drawWinterDial($("winterDial"), dailyClock, dayTime);
    const phaseLabel = phaseLabels[winterPhase(dailyClock, dayTime)];
    const label = `${phaseLabel} ${twoDigits(Math.floor(minutes / 60))}:${twoDigits(minutes % 60)}`;
    setIfChanged($("dayClock"), "textContent", label);
  }

  function syncNightForecastUi(label, title, hideBeacon) {
    const forecast = $("raidForecast");
    const text = $("forecastText");
    const beacon = $("beaconStatus");
    setIfChanged(forecast, "hidden", !label);
    setIfChanged(forecast, "title", title);
    setIfChanged(text, "textContent", label);
    setIfChanged(beacon, "hidden", hideBeacon);
  }

  function paintNightForecast() {
    const { survival, enemies, dailyClock, dayTime } = getState();
    if (survival.peacefulNight) {
      syncNightForecastUi(
        "Peaceful nights",
        "Visitors may come by after dark.",
        true,
      );
      return;
    }
    const raid = survival.raid;
    const forecast = raidForecast(survival.seed, dailyClock, dayTime, raid);
    const remaining =
      raid.remaining +
      (raid.stage === "active" ? countLivingRaiders(enemies) : 0);
    const timing =
      dayTime >= dailyClock.nightStart
        ? `Dawn in ${Math.ceil(DAY_SECONDS - dayTime)} s`
        : dayTime >= dailyClock.duskStart
          ? `Night begins in ${Math.ceil(dailyClock.nightStart - dayTime)} s`
          : "";
    const label =
      raid.stage === "repelled"
        ? "Raid repelled · Collect hearth ash at dawn"
        : raid.stage === "active"
          ? `${forecast.direction} raid · ${remaining} remaining`
          : forecast.tonight
            ? `Tonight: ${forecast.direction} · Weak to ${raidWeakness[forecast.weakness].toLowerCase()}${forecast.warning ? ` · ${Math.ceil(forecast.seconds)} s` : ""}`
            : timing;
    syncNightForecastUi(
      label,
      forecast.tonight ? raidAdvice[forecast.weakness] : "",
      !inBeaconProtection(),
    );
  }

  function drawRaidMarker() {
    const { survival, dailyClock, dayTime } = getState();
    if (survival.peacefulNight) return;
    const forecast = raidForecast(
      survival.seed,
      dailyClock,
      dayTime,
      survival.raid,
    );
    if (!forecast.tonight) return;
    const marker = approaches().marker;
    if (!marker) return;
    const { x, y } = point(marker.x, marker.y);
    if (!inView(x, y)) return;
    const { x: dx, y: dy } = RAID_DIRECTIONS[forecast.direction];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(-dy, -dx));
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = forecast.weakness === "ice" ? "#9de7fb" : "#ffc07d";
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(5, 0);
    ctx.moveTo(1, -4);
    ctx.lineTo(5, 0);
    ctx.lineTo(1, 4);
    ctx.stroke();
    ctx.restore();
  }

  function announceWinter(message, cue) {
    setMessage(message);
    showEncounterToast(message, raidRules.toastMs);
    if (cue) playFeedback(cue);
  }

  function beginWinterDay() {
    const { survival, enemies } = getState();
    const raid = survival.raid;
    finishRaid(raid, countLivingRaiders(enemies));
    const ash = dawnAsh(raid);
    clearNightThreats(true);
    clearRaidPaths();
    survival.raidIce = [];
    const previousDay = survival.winterDay;
    syncDailyClock();
    const { dailyClock: updatedClock } = getState();
    if (
      updatedClock.day > previousDay &&
      repairCampFacilities(
        survival.facilityStates,
        survival.builds,
        bundleMilestones.perks(survival.bundleProgress).repair,
      )
    )
      refreshFacilityCoverage();
    if (raid.day > 0 && raid.day < updatedClock.day) {
      survival.raid = scheduleRaid(
        survival.seed,
        updatedClock.day - 1,
        tuning.spawnFrequency,
      );
    }
    if (!ash) {
      return raid.stage === "active" && raid.day < updatedClock.day
        ? "The raid ended at dawn. No Ember Dust earned."
        : "";
    }
    survival.stock.ember_dust += ash;
    return `Raid repelled! Dawn reward: ${ash} Ember Dust.`;
  }

  return {
    DAY_SECONDS,
    syncDailyClock,
    lightAt,
    updateTime,
    syncNightForecastUi,
    paintNightForecast,
    drawRaidMarker,
    announceWinter,
    beginWinterDay,
  };
}
