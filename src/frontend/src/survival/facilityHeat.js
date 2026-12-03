import { heatAt, thermalFalloff } from "../core/survivalExposure.ts";
import balance from "../data/survival_balance.json";
import { canProcess, facilities } from "../systems/survival/facilities.ts";
import { survivalCellCoordinates } from "../systems/survival/survivalBiomes.ts";
import { SIZE, point } from "./config.js";

const furnaceSources = new Map();

export function buildingHeat(run, player) {
  let heat = heatAt(player, run.survivalHeatSources());
  const { facilityStates, builds } = run.survival;
  for (const cell in facilityStates) {
    const state = facilityStates[cell];
    const def = facilities[builds[cell]];
    if (def?.kind !== "process" || !def.heated) continue;
    if (!canProcess(state, def.recipe, run.recipes[def.recipe])) continue;
    let source = furnaceSources.get(cell);
    if (!source) {
      const at = point(...survivalCellCoordinates(cell));
      source = {
        ...at,
        radius: balance.thermal.furnaceRadiusTiles * SIZE,
        strength: balance.thermal.furnaceStrength,
      };
      if (furnaceSources.size < 256) furnaceSources.set(cell, source);
    }
    heat = Math.max(heat, thermalFalloff(player, source));
  }
  return heat;
}
