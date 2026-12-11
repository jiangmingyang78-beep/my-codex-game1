import { bundleMilestones } from "../core/bundleMilestoneSystem.ts";
import { canProcess } from "../systems/survival/facilities.ts";
import {
  insideSurvivalCamp,
  survivalCellCoordinates,
} from "../systems/survival/survivalBiomes.ts";

import { materialShortfall } from "./materialShortfall.js";

function processingState(state, def, recipe, cell, bundleProgress) {
  if (state.job === "ready")
    return def.recipe === "charBlock"
      ? "Output blocked · Use Collect to take the finished batch."
      : "Output blocked";
  if (state.hp > 0)
    return canProcess(state, def.recipe, recipe) ? "Processing" : "Waiting";
  const repair = bundleMilestones.perks(bundleProgress).repair;
  if (repair <= 0) return "Worn out";
  if (!insideSurvivalCamp(...survivalCellCoordinates(cell)))
    return "Worn out · Dawn repairs only work inside camp";
  return `Worn out · Repairs at dawn (+${Math.min(repair, def.hp)} durability)`;
}

export function paintProcessorStatus(deps, survival, cell, def) {
  const state = survival.facilityStates[cell];
  const recipe = deps.recipes[def.recipe];
  const progress = Math.floor((100 * state.progress) / def.seconds);
  const status = processingState(
    state,
    def,
    recipe,
    cell,
    survival.bundleProgress,
  );
  const missing =
    def.recipe === "charBlock" && status === "Waiting"
      ? materialShortfall(recipe.cost, state.stock, deps.stockLabels)
      : "";
  deps.$("storageStatus").textContent =
    `${deps.stockLabels[def.recipe]} · ${progress}% · ${status}${missing ? ` · ${missing}` : ""}`;
}
