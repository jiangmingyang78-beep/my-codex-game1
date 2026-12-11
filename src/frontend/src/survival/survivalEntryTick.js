import { advanceCycleWeather } from "../core/advanceCycleWeather.ts";
import { climateForDay } from "../core/cyclePressureSystem.ts";
import { rainWeightForDay } from "../systems/myth/mythEquipment.ts";
import { snowShelterAt } from "../systems/myth/ritualFacilities.ts";
import { modifier } from "../systems/omens/almanac.js";
import { makeFolkloreTick } from "./folkloreRuntime.js";
import { createLocalPlantGrowth } from "./localPlantGrowth.js";
import { tickMythGear } from "./mythGearRuntime.js";
import { makeSacredTreeTick } from "./mythTreeRuntime.js";
import { tickRitualFacilities } from "./ritualFacilityRuntime.js";
import { entryImports } from "./survivalEntryImports.js";
import { advanceSurvivalPressure } from "./survivalPressure.js";

const {
  insideFireCircle,
  shouldDespawn,
  spawnRadii,
  tickWinterNeeds,
  tickHearth,
  tickPlants,
  winter,
  winterPhase,
  getWeatherModifiers,
  SIZE,
  distance,
} = entryImports;

function nearHeatSource(player, sources) {
  for (const source of sources) {
    const { radius } = source;
    if (
      Math.abs(player.x - source.x) > radius ||
      Math.abs(player.y - source.y) > radius
    )
      continue;
    if (distance(player, source) <= radius) return true;
  }
  return false;
}

export function createSurvivalEntryTick(run) {
  const tickSacredTrees = makeSacredTreeTick(run);
  const tickFolklore = makeFolkloreTick(run);
  const { localPlantGrowth, sampleFrontierVisits } =
    createLocalPlantGrowth(run);

  function updateSurvival(dt) {
    run.observeEncounters();
    if (run.phase !== "play") return;
    const previous = run.survival.age % run.DAY_SECONDS;
    const lastSecond = Math.floor(run.survival.age);
    run.survival.age += dt;
    if (Math.floor(run.survival.age) !== lastSecond) {
      const radius = spawnRadii(run.tuning, SIZE, run.spawnView()).despawn;
      run.enemies = run.enemies.filter((e) => {
        if (e.hp > 0 && !shouldDespawn(e, run.player, radius)) return true;
        run.nightMobPool.release(e);
        return false;
      });
      run.setWildlife(
        run.getWildlife().filter((a) => !shouldDespawn(a, run.player, radius)),
      );
    }
    const before = run.survival.age - dt;
    const day = Math.floor(run.survival.age / run.DAY_SECONDS) + 1;
    const weatherEvent = advanceCycleWeather(
      run.weatherState,
      dt,
      before,
      run.DAY_SECONDS,
      rainWeightForDay(
        run.survival.myth,
        Math.floor(before / run.DAY_SECONDS) + 1,
      ),
    );
    run.weatherMods = getWeatherModifiers(
      run.weatherState,
      climateForDay(day).season.growth,
    );
    run.weatherMods.moveSpeedMult *= modifier(run.survival, "CloudQi");
    run.weatherMods.plantGrowthMult *= modifier(run.survival, "Celestial");
    const newSecond = lastSecond !== Math.floor(run.survival.age);
    const folklore = tickFolklore(day, before, newSecond);
    tickMythGear(run, before, day, dt);
    tickSacredTrees(day, before, newSecond);
    tickRitualFacilities(run, before, day, newSecond);
    if (
      newSecond &&
      run.dailyClock.day === Math.floor(run.survival.age / run.DAY_SECONDS) + 1
    ) {
      run.refreshRaidIce();
    }
    run.survivalElementStep(
      dt,
      newSecond && run.weatherMods.weatherId === "blizzard",
    );
    if (run.phase !== "play") return;
    if (weatherEvent && !folklore)
      run.$("weatherLabel").textContent = weatherEvent.name;
    run.updateWildlife(dt);
    sampleFrontierVisits();
    tickPlants(
      run.plantRegistry,
      dt,
      run.weatherMods,
      run.survivalHeatSources(),
      SIZE,
      run.canMatureSurvivalPlant,
      localPlantGrowth,
    );
    run.dayTime = run.survival.age % run.DAY_SECONDS;
    let raidReceipt = "";
    if (
      run.dailyClock.day !==
      Math.floor(run.survival.age / run.DAY_SECONDS) + 1
    ) {
      raidReceipt = run.beginWinterDay();
      if (!raidReceipt)
        run.announceWinter(
          run.survival.peacefulNight
            ? "Dawn. The night visitors have gone home."
            : "Dawn is here, Nightwalkers return to the woods.",
        );
      run.writeSave();
    }
    const night = winterPhase(run.dailyClock, run.dayTime) === "night";
    if (
      previous < run.dailyClock.duskStart &&
      run.dayTime >= run.dailyClock.duskStart
    ) {
      run.announceWinter(
        "And the sky is darkening, and the day is returning to the camp to fill the wood.",
        "dusk",
      );
    }
    const wasLit = run.survival.fuel > 0;
    tickHearth(
      run.survival,
      dt,
      run.weatherMods.fireDrainMult,
      run.tuning.fuelConsumptionMultiplier,
      night,
    );
    if (wasLit !== run.survival.fuel > 0) run.invalidateHeatSources();
    advanceSurvivalPressure(run, dt, before, night);
    run.updateCampShelter(dt, night);
    run.updateCampCritters(dt);
    run.updateTime();
    run.tickRaid();
    if (weatherEvent && !folklore)
      run.say(`The weather turns into something: ${weatherEvent.name}`);
    let coldRate = 0;
    if (
      (night || run.weatherMods.blizzard) &&
      run.survival.warmUntil <= run.survival.age &&
      !snowShelterAt(
        run.survival.myth,
        Math.floor(run.player.x / SIZE),
        Math.floor(run.player.y / SIZE),
        run.survival.age,
      ).sheltered &&
      !nearHeatSource(run.player, run.survivalHeatSources())
    ) {
      const cold =
        (night ? winter.exposedNightHunger : 0) +
        (run.weatherMods.blizzard
          ? run.survival.cozyMode
            ? Math.max(0.45, run.tuning.coldHungerPerSecond)
            : run.tuning.coldHungerPerSecond
          : 0);
      coldRate =
        cold *
        run.dailyClock.cold *
        (run.elementGrid.at(
          Math.floor(run.player.x / SIZE),
          Math.floor(run.player.y / SIZE),
        )?.scorched
          ? 0.65
          : 1);
    }
    const fire = run.mainCampCircle();
    const wasShivering = run.survival.shivering;
    const starving = tickWinterNeeds(run.survival, dt, {
      cozyMode: run.survival.cozyMode,
      foodRate:
        (run.player.moving
          ? run.rates.movingHungerPerSec
          : run.rates.idleHungerPerSec) / modifier(run.survival, "Starlight"),
      coldRate,
      atHearth: insideFireCircle(run.player, fire),
      condition: run.survival.survivalCondition,
    });
    if (run.survival.cozyMode && wasShivering !== run.survival.shivering) {
      run.setMessage(
        run.survival.shivering
          ? "You're shivering. Stay beside a lit campfire or use a hot provision, such as Pine Needle Tea."
          : "You warmed up. Shivering cleared.",
      );
      run.writeSave();
    }
    if (starving && run.player.hurt === 0) {
      run.player.hp--;
      run.player.hurt = 3;
      run.flash = 0.22;
      run.renderHud();
      run.sound("hurt");
      if (run.player.hp <= 0) {
        run.finish(false);
        return;
      }
    }
    if (
      night &&
      run.player.hp < run.maxHealth() &&
      run.nearbyStructure("emberBrazier", 4)
    ) {
      run.emberBrazierTime += dt;
      if (run.emberBrazierTime >= 8) {
        run.emberBrazierTime -= 8;
        const before = run.player.hp;
        run.player.hp = Math.min(run.maxHealth(), before + 1);
        run.renderHud();
        const gain = Number((run.player.hp - before).toFixed(2));
        const amount = gain ? `Health +${gain}` : "Health gain <0.01";
        run.say(`Ember Brazier: ${amount}.`, "heal");
        run.sparks(run.player.x, run.player.y - 4, "#ffd394", 8, "ember");
      }
    } else run.emberBrazierTime = 0;
    run.updateSurvivalFarms(dt, night, fire);
    if (raidReceipt) run.announceWinter(raidReceipt);
  }

  return { updateSurvival, localPlantGrowth };
}
