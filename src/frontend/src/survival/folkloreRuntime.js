import { climateForDay } from "../core/cyclePressureSystem.ts";
import {
  applyFolkloreWeather,
  currentFolklore,
  selectFolkloreWeather,
} from "../systems/myth/folkloreWeather.ts";
import { toriiWardAt } from "../systems/myth/mythAutomation.ts";
import {
  claimMythToday,
  mythClaimedToday,
} from "../systems/myth/mythClaims.ts";
import {
  foxLanternTracks,
  mythEncounterRoll,
} from "../systems/myth/mythEncounters.ts";
import { snowShelterAt } from "../systems/myth/ritualFacilities.ts";
import {
  hasSacredInfluence,
  trackedSacredTrees,
} from "../systems/myth/sacredTrees.ts";
import { journal } from "../systems/omens/almanac.js";
import { winterPhase } from "../systems/survival/rhythm.js";
import { SIZE, point } from "./config.js";
import { createSnowVisitorHint } from "./snowVisitorHint.js";

export function makeFolkloreTick(run) {
  let owner;
  let presented;
  const events = [];
  const updateSnowVisitorHint = createSnowVisitorHint(run);
  return (day, before, newSecond) => {
    const { survival, player, dailyClock, weatherMods } = run;
    const { season, hazard } = climateForDay(day);
    const phase = winterPhase(dailyClock, survival.age % run.DAY_SECONDS);
    updateSnowVisitorHint(day, season, phase);
    const x = Math.floor(player.x / SIZE);
    const y = Math.floor(player.y / SIZE);
    const previousDay = Math.floor(before / run.DAY_SECONDS) + 1;
    const dawn = day !== previousDay;
    if (
      dawn &&
      mythClaimedToday(survival.myth, previousDay, "hyakki_endured") &&
      claimMythToday(survival.myth, day, "hyakki_dawn_reward")
    ) {
      const signs = journal(survival);
      signs.focus += 1;
      run.dropGroundItems(point(x, y), { kitsunebi_dust: 1 });
    }
    if (newSecond && !hazard) {
      const picked = selectFolkloreWeather(survival.myth, {
        seed: survival.seed ?? 0,
        generation: survival.generationVersion,
        day,
        age: survival.age,
        season: season.id,
        hazard: false,
        phase,
        baseWeather: weatherMods.weatherId,
        shore: run.isSurvivalNearWater(x, y),
        festival: survival.omens?.festival ?? false,
        sanity: survival.survivalCondition.sanity,
        auspicious: survival.omens?.synergies?.length > 0,
      });
      if (picked) run.writeSave();
    }
    const active = hazard
      ? undefined
      : currentFolklore(survival.myth, survival.age);
    if (active) {
      applyFolkloreWeather(weatherMods, active);
      weatherMods.folkloreSprite = active.id;
      if (newSecond && active.id === "auspicious_snow") {
        events.length = 0;
        for (let dy = -3; dy <= 3; dy++)
          for (let dx = -3; dx <= 3; dx++) {
            const tile = run.elementGrid.at(x + dx, y + dy);
            if (tile?.scorched)
              run.elementGrid.blastGround(x + dx, y + dy, true, events);
          }
        if (events.length) run.presentElements(events);
      }
      const ward =
        active.id === "hyakki_mist" &&
        toriiWardAt(
          survival.myth,
          player.x / SIZE - 0.5,
          player.y / SIZE - 0.5,
          day,
        );
      if (ward) weatherMods.fogAlpha = 0;
      if (active.id === "hyakki_mist" && phase === "night" && newSecond) {
        const trees = trackedSacredTrees(run.plantRegistry, survival.age);
        if (
          ward ||
          run
            .survivalHeatSources()
            .some(
              (light) =>
                Math.hypot(player.x - light.x, player.y - light.y) <=
                light.radius,
            ) ||
          snowShelterAt(survival.myth, x, y, survival.age).sheltered ||
          hasSacredInfluence(trees, x, y, "wardRadius", "shinboku_cedar")
        ) {
          claimMythToday(survival.myth, day, "hyakki_endured");
        }
      }
    }
    const camp = run.survivalCamp;
    if (
      survival.generationVersion >= 6 &&
      phase === "night" &&
      survival.fuel > 8 &&
      !mythClaimedToday(survival.myth, day, "agni_flicker") &&
      mythEncounterRoll(survival.seed ?? 0, day, camp.x, camp.y) < 0.35
    ) {
      weatherMods.fireDrainMult *= 1.35;
    }
    if (owner !== survival || presented !== active?.id) {
      owner = survival;
      presented = active?.id;
      run.$("weatherLabel").textContent = weatherMods.name;
      if (active) run.say(active.name, active.effect.cue);
    }
    return active;
  };
}

const lanternLightsByWorld = new WeakMap();
const noLanterns = [];

export function folkloreLanternLights(survival, clock, time, sources) {
  for (const light of folkloreLanternSites(survival, clock, time))
    sources.push(light);
}

export function folkloreLanternSites(survival, clock, time) {
  const day = clock.day;
  if (
    time < clock.duskStart ||
    !mythClaimedToday(survival.myth, day, "kitsune_sunshower") ||
    mythClaimedToday(survival.myth, day, "kitsune_parade")
  )
    return noLanterns;
  let record = lanternLightsByWorld.get(survival);
  if (record?.day !== day) {
    const lights = foxLanternTracks(survival.seed ?? 0, day).map((track) => ({
      id: `fox-lantern:${track.x},${track.y}`,
      x: (track.x + 0.5) * SIZE,
      y: (track.y + 0.5) * SIZE,
      radius: 26,
      color: track.genuine ? [108, 222, 211] : [164, 192, 220],
    }));
    record = { day, lights };
    lanternLightsByWorld.set(survival, record);
  }
  return record.lights;
}
