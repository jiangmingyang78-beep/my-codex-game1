import { omenHearthMultiplier } from "../systems/omens/traditions.js";
import { fireDrainRate, hearth } from "../systems/survival/campProjects.ts";
import { SIZE } from "./config.js";
import { survivalWellDetails } from "./survivalWellDetails.js";

export function survivalCampSiteDetails(run, cell) {
  if (run.sameTile(cell, run.survivalCamp)) {
    const camp = {
      title: run.camp.name,
      rows: [
        ["Fuel", `${Math.ceil(run.survival.fuel)} / ${hearth.capacity}`],
        [
          "Light",
          run.survival.fuel > 0
            ? `${(run.mainCampCircle().radius / SIZE).toFixed(1)} tiles`
            : "Out · Add fuel in the Technology tree.",
        ],
      ],
    };
    if (run.survival.fuel > 0) {
      const drain = fireDrainRate(
        run.weatherMods.fireDrainMult,
        run.campProjectDone("windHearth"),
        run.tuning.fuelConsumptionMultiplier *
          omenHearthMultiplier(run.survival.omens),
      );
      camp.rows.push([
        "Fuel time",
        drain > 0
          ? `~${Math.ceil(run.survival.fuel / drain)} s at current rate`
          : "No passive fuel use",
      ]);
    }
    return camp;
  }
  return run.sameTile(cell, run.well) ? survivalWellDetails(run) : null;
}
