import { fillTaipingVat } from "../systems/myth/ritualFacilities.ts";
import {
  ripeCrop,
  waterFarmPlot,
  waterPlantAt,
} from "../systems/survival/plantSystem.ts";
import { WATER_CAPACITY } from "./config.js";

export function createFarmWatering(deps, links) {
  const { actionAt, getWell, layRaidIce, sparks, getState } = deps;
  function actWater(cell, plantRegistry, x, y, at, type, s, plot, plant) {
    const vat = getState().survival.myth.facilitiesByTile?.[`${x},${y}`];
    if (vat?.id === "taiping_vat") {
      if (!fillTaipingVat(vat, s)) {
        links.say("The vat is full or the canteen is empty.", "denied");
        return false;
      }
      actionAt("pour", at, "can");
      links.say(`Taiping Vat refilled. Water: ${vat.water}.`, "frost");
      return true;
    }
    if (
      vat?.id === "baoli_stepwell" ||
      type === 5 ||
      links.sameTile(cell, getWell())
    ) {
      actionAt("reach", at, "can");
      s.water = WATER_CAPACITY;
      links.say("The canteen is full.", "heal");
      return true;
    }
    if (plant) {
      if (s.water <= 0) {
        links.say(
          "The kettle is empty. Water is loaded at wells or by the pool.",
          "denied",
        );
        return;
      }
      if (!waterPlantAt(plantRegistry, x, y)) {
        links.say(
          plant.stump
            ? "A stump won't grow back. Clear it before planting."
            : plant.stage === 2
              ? "This plant does not need water."
              : "The soil is already wet.",
          "denied",
        );
        return;
      }
      s.water--;
      actionAt("pour", at, "can");
      sparks(at.x, at.y - 2, "#87cbd3", 8, "water");
      links.say(
        "Water has been poured, and the plant will keep the radiance.",
        "frost",
      );
      return true;
    }
    if (!plot && s.water > 0 && layRaidIce(cell)) {
      s.water--;
      actionAt("pour", at, "can");
      sparks(at.x, at.y - 2, "#a6e2f2", 8, "water");
      links.say(
        "Thin ice laid. The approach will stay slippery through tonight.",
        "frost",
      );
      return true;
    }
    if (!plot?.crop || s.water <= 0) {
      links.say(
        s.water <= 0
          ? "The kettle is empty. Water is loaded at wells or by the pool."
          : "First, we plant in the fields.",
        "denied",
      );
      return;
    }
    if (!waterFarmPlot(plot)) {
      links.say(
        ripeCrop(plot)
          ? "Wheat is mature and harvestable."
          : "The soil is already wet.",
      );
      return;
    }
    actionAt("pour", at, "can");
    s.water--;
    sparks(at.x, at.y - 2, "#87cbd3", 10, "water");
    links.say(
      "Watered wheat. It grows in daylight while the soil is moist.",
      "frost",
    );
    return true;
  }
  return actWater;
}
