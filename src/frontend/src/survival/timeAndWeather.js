import { playContextSfx } from "../game/audio/sfx.ts";
import { drawWinterDial } from "../game/world/SnowClockArt.ts";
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
import { lerp } from "../systems/survival/survivalNoise.ts";
import {
  CLOCK_STEP_MINUTES,
  clamp,
  dayStages,
  point,
  raidAdvice,
  raidWeakness,
} from "./config.js";

const phaseLabels = { day: "Day", dusk: "Dusk", night: "Long night" };
const twoDigits = (value) => String(value).padStart(2, "0");
const blendStageColor = (from, to, field, blend) =>
  from[field].map((value, i) => lerp(value, to[field][i], blend));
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
  getAudio,
  approaches,
  inView,
  inBeaconProtection,
  clearNightThreats,
  clearRaidPaths,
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

  function lightAt(seconds) {
    const { dailyClock } = getState();
    const elapsed = ((seconds % DAY_SECONDS) + DAY_SECONDS) % DAY_SECONDS;
    const { duskStart, nightStart } = dailyClock;
    const step =
      elapsed < duskStart
        ? (4 * elapsed) / duskStart
        : elapsed < nightStart
          ? 4 + (2 * (elapsed - duskStart)) / (nightStart - duskStart)
          : 6 + (2 * (elapsed - nightStart)) / (DAY_SECONDS - nightStart);
    const index = Math.floor(step);
    const a = dayStages[index];
    const b = dayStages[(index + 1) % dayStages.length];
    const blend = clamp((step - index - 0.13) / 0.87, 0, 1);
    const ease = blend * blend * blend * (blend * (blend * 6 - 15) + 10);
    return {
      name: a.name,
      ambient: blendStageColor(a, b, "ambient", ease),
      sky: blendStageColor(a, b, "sky", ease),
      sx: lerp(a.sx, b.sx, ease),
      sy: lerp(a.sy, b.sy, ease),
      shade: lerp(a.shade, b.shade, ease),
      glow: lerp(a.glow, b.glow, ease),
    };
  }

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
    const { muted } = getState();
    setMessage(message);
    showEncounterToast(message, raidRules.toastMs);
    const { context, mix } = getAudio();
    if (cue && !muted && context?.state === "running")
      playContextSfx(context, mix, cue);
  }

  function beginWinterDay() {
    const { survival, enemies } = getState();
    const raid = survival.raid;
    finishRaid(raid, countLivingRaiders(enemies));
    const ash = dawnAsh(raid);
    clearNightThreats(true);
    clearRaidPaths();
    survival.raidIce = [];
    syncDailyClock();
    const { dailyClock: updatedClock } = getState();
    if (raid.day > 0 && raid.day < updatedClock.day) {
      survival.raid = scheduleRaid(
        survival.seed,
        updatedClock.day - 1,
        tuning.spawnFrequency,
      );
    }
    if (!ash) return "";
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
