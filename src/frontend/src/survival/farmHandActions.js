import {
  campProjectEffects,
  tickHearth,
} from "../systems/survival/campProjects.ts";
import { getPlantDef } from "../systems/survival/plantSystem.ts";
import { insideSurvivalCamp as insideCamp } from "../systems/survival/survivalBiomes.ts";
import {
  getWeatherModifiers,
  tickWeather,
} from "../systems/survival/weatherSystem.ts";
import { MAX_HP, distance } from "./config.js";

export function createFarmHandActions(deps, links) {
  const {
    $,
    getSurvivalCamp,
    tuning,
    recipes,
    DAY_SECONDS,
    getState,
    setWeatherMods,
    setDayTime,
    setEmberBrazierTime,
    incrementObstacleVersion,
    clearRaidPaths,
    invalidateHeatSources,
    survivalElementStep,
    updateTime,
    beginWinterDay,
    renderHud,
    actionAt,
    openTechTree,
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
        links.say(
          "Press T to view the tank fuel and camp facility.2 may also be used for wheat toast.",
        );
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
      incrementObstacleVersion();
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
    if (build === "bed") {
      if (dayTime < dailyClock.nightStart) {
        links.say("It's still light. It's not until dark.", "denied");
        return false;
      }
      if (
        !survival.peacefulNight &&
        survival.raid.day === dailyClock.day &&
        ["waiting", "active"].includes(survival.raid.stage)
      ) {
        links.say(
          "The night of the raid was not able to sleep, but the camp was secured.",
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
      let latestMods = getState().weatherMods;
      while (sleeping > 0) {
        const step = Math.min(sleeping, 1);
        tickWeather(weatherState, step, dailyClock.day);
        latestMods = getWeatherModifiers(weatherState);
        setWeatherMods(latestMods);
        survivalElementStep(step, false, true);
        tickHearth(
          survival,
          step,
          latestMods.fireDrainMult,
          tuning.fuelConsumptionMultiplier,
          true,
        );
        sleeping -= step;
      }
      invalidateHeatSources();
      $("weatherLabel").textContent = latestMods.name;
      survival.age = dailyClock.day * DAY_SECONDS;
      setDayTime(0);
      const reward = beginWinterDay();
      setEmberBrazierTime(0);
      player.hp = Math.min(MAX_HP, player.hp + 2);
      survival.hunger = Math.max(1, survival.hunger - (10 - savedHunger));
      for (const animal of survival.animals) links.progressAnimal(animal, rest);
      updateTime();
      renderHud();
      links.say(reward || "You slept till the next day at dawn.", "heal");
      return true;
    }
    if (plot?.crop) {
      if (links.harvestPlant(cell)) return true;
      links.say(
        `Wheat grows ${Math.floor((plot.growth / 24) * 100)}%${plot.water > 0 ? ", Soil humid." : ", Water needs to be poured."}`,
      );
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
