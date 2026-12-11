import { climateForDay } from "../core/cyclePressureSystem.ts";
import {
  applyFolkloreWeather,
  currentFolklore,
  selectFolkloreWeather,
} from "../systems/myth/folkloreWeather.ts";
import { toriiWardAt } from "../systems/myth/mythAutomation.ts";
import {
  foxLanternTracks,
  mythEncounterRoll,
  settleFolkloreEncounter,
  yukiHearthFuel,
  yukiHearthRange,
  yukiKnockAt,
} from "../systems/myth/mythEncounters.ts";
import { ghostLanternLit } from "../systems/myth/mythEquipment.ts";
import { claimMythToday, mythClaimedToday } from "../systems/myth/mythState.ts";
import { snowShelterAt } from "../systems/myth/ritualFacilities.ts";
import {
  hasSacredInfluence,
  trackedSacredTrees,
} from "../systems/myth/sacredTrees.ts";
import { journal } from "../systems/omens/almanac.js";
import { winterPhase } from "../systems/survival/rhythm.js";
import { SIZE, point } from "./config.js";
import { withSaveWarning } from "./saveWarning.js";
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

export function interactFolklore(deps, links, cell, at) {
  const state = deps.getState();
  const { survival, dailyClock, dayTime, weatherMods } = state;
  if (survival.generationVersion < 6) return false;
  const day = dailyClock.day;
  const { season } = climateForDay(day);
  const night = dayTime >= dailyClock.nightStart;
  const camp = deps.getSurvivalCamp();
  const range = Math.hypot(cell.x - camp.x, cell.y - camp.y);
  const evening = dayTime >= dailyClock.duskStart;
  const roll = mythEncounterRoll(survival.seed ?? 0, day, cell.x, cell.y);
  const sameCamp = links.sameTile(cell, camp);
  const trail =
    evening && mythClaimedToday(survival.myth, day, "kitsune_sunshower")
      ? foxLanternTracks(survival.seed ?? 0, day).find((track) =>
          links.sameTile(cell, track),
        )
      : undefined;
  let id;
  if (night && sameCamp && survival.fuel > 8 && roll < 0.35)
    id = "agni_flicker";
  else if (
    night &&
    weatherMods.blizzard &&
    yukiKnockAt(survival.seed ?? 0, day, cell.x, cell.y, range)
  )
    id = "yuki_knock";
  else if (trail) id = "kitsune_parade";
  else if (
    (season.id === "winter" || season.id === "monsoon") &&
    deps.isSurvivalNearWater(cell.x, cell.y) &&
    roll < 0.22
  )
    id = "samudra_pool";
  if (!id) return false;
  if (id === "kitsune_parade" && !trail.genuine && ghostLanternLit(survival)) {
    links.say("The cold flame reveals a false trail.", "cue");
    return true;
  }
  const result = settleFolkloreEncounter(survival.myth, survival.stock, id, {
    seed: survival.seed ?? 0,
    day,
    season: season.id,
    x: cell.x,
    y: cell.y,
    light: survival.fuel >= yukiHearthFuel && range <= yukiHearthRange,
    daring: state.keys.has("shift"),
    trueClue: trail?.genuine === true,
  });
  if (!result) return false;
  const condition = survival.survivalCondition;
  condition.temperature = Math.max(
    0,
    Math.min(100, condition.temperature + (result.warmth ?? 0)),
  );
  condition.sanity = Math.max(
    0,
    Math.min(100, condition.sanity + (result.sanity ?? 0)),
  );
  if (result.loot) deps.dropGroundItems(at, result.loot);
  deps.survivalHud();
  const saved = deps.writeSave();
  const claimed = mythClaimedToday(survival.myth, day, id);
  links.say(
    claimed ? withSaveWarning(result.message, saved) : result.message,
    "cue",
  );
  return true;
}
