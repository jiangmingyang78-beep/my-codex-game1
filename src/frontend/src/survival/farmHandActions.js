import { offerTorii } from "../systems/myth/mythAutomation.ts";
import { shelterOffering } from "../systems/myth/ritualFacilities.ts";
import { facilities } from "../systems/survival/facilities.ts";
import { getPlantDef } from "../systems/survival/plantSystem.ts";
import { SIZE, distance } from "./config.js";
import { farmPlotProgress } from "./farmPlotClock.js";
import { materialShortfall } from "./materialShortfall.js";
import { survivalInkMaxHp } from "./survivalInkHealth.js";
import { restUntilDawn } from "./survivalRest.js";

export function createFarmHandActions(deps, links) {
  const {
    getSurvivalCamp,
    recipes,
    stockLabels,
    getState,
    incrementObstacleVersion,
    clearRaidPaths,
    renderHud,
    actionAt,
    openTechTree,
    openPack,
    beginCraft,
    stockCanPay,
    cultivatedAt,
    tendWildAnimal,
    getWildlife,
  } = deps;
  function interactWithHand(cell, id, at, plot, build) {
    const { survival, player, enemies, dailyClock } = getState();
    const cultivated = cultivatedAt(cell.x, cell.y);
    if (cultivated) {
      if (links.harvestCrops(cell)) return true;
      const def = getPlantDef(cultivated.plantId);
      if (def.harvestMode === "fell") {
        links.say(
          cultivated.stump
            ? "Hold to clear this stump."
            : "Hold to chop this tree.",
        );
      } else {
        links.say(`${def.name} is still growing.`);
      }
      return false;
    }
    if (links.sameTile(cell, getSurvivalCamp())) {
      if (survival.fuel <= 0) {
        openTechTree();
        return false;
      }
      const canBake = stockCanPay(recipes.bread.cost);
      const canRecover =
        survival.hunger >= 42 && player.hp < survivalInkMaxHp(survival);
      if (
        canRecover &&
        (player.hp <= survivalInkMaxHp(survival) / 2 || !canBake)
      ) {
        player.hp = survivalInkMaxHp(survival);
        survival.hunger -= 12;
        renderHud();
        links.say("Life has been restored by the bonfire.", "heal");
      } else if (canBake) {
        beginCraft("bread");
      } else {
        const needed = materialShortfall(
          recipes.bread.cost,
          survival.stock,
          stockLabels,
        );
        links.say(
          `${needed} to bake Bread. Open the Technology tree for campfire options.`,
        );
        return false;
      }
      return true;
    }
    if (build === "gate") {
      if (survival.open[id]) {
        const stepOut = links.cellOverlaps(player, at);
        if (
          stepOut ||
          survival.animals.some((animal) => links.cellOverlaps(animal, at)) ||
          enemies.some((enemy) => enemy.hp > 0 && links.cellOverlaps(enemy, at))
        ) {
          links.say(
            stepOut
              ? "Step out of the gate, then close it."
              : "Wait for the creature to clear the gate, then close it.",
            "denied",
          );
          return false;
        }
      }
      actionAt("reach", at, "hand");
      survival.open[id] = !survival.open[id];
      clearRaidPaths();
      incrementObstacleVersion(cell.x, cell.y);
      links.say(
        survival.open[id] ? "The gate is open." : "The gate is closed.",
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
        const reach = def.radius / SIZE;
        links.say(
          `Move within ${reach} ${reach === 1 ? "tile" : "tiles"} of the ${deps.plans[build].name} to use it.`,
          "denied",
        );
        return false;
      }
      openPack(id);
      return true;
    }
    const lodge = survival.myth.facilitiesByTile?.[`${cell.x},${cell.y}`];
    if (lodge?.id === "torii_ward") {
      if (
        offerTorii(
          survival.myth,
          survival.stock,
          cell.x,
          cell.y,
          dailyClock.day,
        )
      ) {
        links.say("The Ofuda has consecrated the Torii Ward.", "heal");
        return true;
      }
      links.say(
        lodge.wardExpiresDay > dailyClock.day
          ? `Torii Ward lasts until day ${lodge.wardExpiresDay}.`
          : "Offer an Ofuda to consecrate the Torii Ward.",
        "cue",
      );
      return false;
    }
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
    if (build === "bed" || build === "kamakura_dome")
      return restUntilDawn(deps, links, cell, at);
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
    links.say("Nothing to use here. Try a crop, animal, or camp facility.");
    return false;
  }

  return { interactWithHand };
}
