import { hearth } from "../systems/survival/campProjects.ts";
import { SIZE } from "./config.js";
import { survivalWellDetails } from "./survivalWellDetails.js";

export function survivalCampSiteDetails(run, cell) {
  if (run.sameTile(cell, run.survivalCamp)) {
    return {
      title: run.camp.name,
      rows: [
        ["Fuel", `${Math.ceil(run.survival.fuel)} / ${hearth.capacity}`],
        ["Light", `${(run.mainCampCircle().radius / SIZE).toFixed(1)} tiles`],
      ],
    };
  }
  return run.sameTile(cell, run.well) ? survivalWellDetails(run) : null;
}
