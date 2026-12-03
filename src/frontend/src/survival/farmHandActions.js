import { advanceCycleWeather } from "../core/advanceCycleWeather.ts";
import { climateForDay } from "../core/cyclePressureSystem.ts";
import {
  hasXirang,
  shelterOffering,
} from "../systems/myth/ritualFacilities.ts";
import {
  campProjectEffects,
  tickHearth,
} from "../systems/survival/campProjects.ts";
import { facilities } from "../systems/survival/facilities.ts";
import { getPlantDef } from "../systems/survival/plantSystem.ts";
import {
  insideSurvivalCamp as insideCamp,
  survivalCellCoordinates,
} from "../systems/survival/survivalBiomes.ts";
import { getWeatherModifiers } from "../systems/survival/weatherSystem.ts";
import { MAX_HP, distance } from "./config.js";
import { farmPlotProgress, tickFarmPlot } from "./farmPlotClock.js";
import { materialShortfall } from "./materialShortfall.js";
import { tickSurvivalAutomation } from "./survivalAutomation.js";

export function createFarmHandActions(deps, links) {
  const {
    $,
    getSurvivalCamp,
    tuning,
    recipes,
    stockLabels,
    DAY_SECONDS,
    getState,
    setWeatherMods,
    setDayTime,
    setEmberBrazierTime,
    incrementObstacleVersion,
    clearRaidPaths,
    invalidateHeatSources,
    survivalElementStep,
    advanceSleepingCondition,
    updateTime,
    beginWinterDay,
    renderHud,
    actionAt,
    openTechTree,
    openPack,
    beginCraft,
    stockCanPay,
    campProjectDone,
    cultivatedAt,
    tendWildAnimal,
    getWildlife,
  } = deps;
  function interactWithHand(cell, id, at, plot, build) {
    const { survival, player, enemies, dailyClock, dayTime, weatherState } =
      getState();
    const cultivated = cultivatedAt(cell.x, cell.y);
    if (cultivated) {
      if (links.harvestCrops(cell)) return true;
      const def = getPlantDef(cultivated.plantId);
      links.say(
        def.harvestMode === "fell"
          ? "Left key long press to cut or clear the stake."
          : `${def.name}Still growing.`,
      );
      return false;
    }
    if (links.sameTile(cell, getSurvivalCamp())) {
      if (survival.fuel <= 0) {
        openTechTree();
        return false;
      }
      if (stockCanPay(recipes.bread.cost)) {
        beginCraft("bread");
      } else if (survival.hunger >= 42 && player.hp < MAX_HP) {
        player.hp = MAX_HP;
        survival.hunger -= 12;
        renderHud();
        links.say("Life has been restored by the bonfire.", "heal");
      } else {
        const needed = materialShortfall(
          recipes.bread.cost,
          survival.stock,
          stockLabels,
        );
        links.say(`${needed} to bake Bread. Press T for campfire options.`);
        return false;
      }
      return true;
    }
    if (build === "gate") {
      if (
        survival.open[id] &&
        [player, ...survival.animals, ...enemies.filter((e) => e.hp > 0)].some(
          (e) => links.cellOverlaps(e, at),
        )
      ) {
        links.say("The fence is blocked.", "denied");
        return false;
      }
      actionAt("reach", at, "hand");
      survival.open[id] = !survival.open[id];
      clearRaidPaths();
      incrementObstacleVersion(cell.x, cell.y);
      links.say(
        survival.open[id] ? "The gate is open." : "The fence is closed.",
        "stone",
      );
      return true;
    }
    if (build === "researchDesk") {
      openTechTree();
      return false;
    }
    const def = facilities[build];
    if (def?.kind === "storage" || def?.kind === "process") {
      if (def.kind === "process" && distance(player, at) > def.radius) {
        links.say("Move closer to access the processor.", "denied");
        return false;
      }
      openPack(id);
      return true;
    }
    const lodge = survival.myth.facilitiesByTile?.[`${cell.x},${cell.y}`];
    if (
      lodge?.id === "kamakura_dome" &&
      shelterOffering(
        lodge,
        survival.stock,
        survival.survivalCondition,
        dailyClock.day,
      )
    ) {
      links.say(
        "The snow shelter's offering restored warmth and resolve.",
        "heal",
      );
      return true;
    }
    if (build === "bed" || build === "kamakura_dome") {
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
        advanceCycleWeather(weatherState, step, before, DAY_SECONDS);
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
      const receipt = `Slept until dawn. Health +${health} · Fullness ${fullness < 0 ? `−${-fullness}` : fullness}.`;
      links.say(reward ? `${receipt} ${reward}` : receipt, "heal");
      return true;
    }
    if (plot?.crop) {
      if (links.harvestPlant(cell)) return true;
      const progress = farmPlotProgress(plot);
      const soil =
        plot.water > 0
          ? "Soil is moist."
          : "Use the Watering Can on this plot.";
      links.say(`Wheat ${progress}% grown. ${soil}`);
      return false;
    }
    const animal =
      build === "coop"
        ? survival.animals.find((a) => distance(a.home, at) < 1)
        : survival.animals.find((a) => distance(a, at) < 11);
    if (animal && links.careFor(animal)) {
      actionAt("reach", animal, "hand");
      return true;
    }
    if (animal) return false;
    const wildAnimal = getWildlife().find((a) => a.id === id);
    if (wildAnimal) {
      if (!tendWildAnimal(wildAnimal)) return false;
      actionAt("reach", wildAnimal, "hand");
      return true;
    }
    if (links.harvestPlant(cell)) return true;
    links.say(
      "The harvest of crops, the care of animals or the use of nearby facilities is carried out by hand.",
    );
    return false;
  }

  return { interactWithHand };
}
