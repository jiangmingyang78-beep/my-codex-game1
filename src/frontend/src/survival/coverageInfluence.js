import { ritualRadius } from "../systems/myth/ritualFacilities.ts";
import { sacredTree, trackedSacredTrees } from "../systems/myth/sacredTrees.ts";
import {
  campProjectEffects,
  campProjects,
} from "../systems/survival/campProjects.ts";
import { facilities } from "../systems/survival/facilities.ts";
import { survivalCellCoordinates } from "../systems/survival/survivalBiomes.ts";
import { SIZE, buildLightRadius } from "./config.js";

const layerFor = { water: 1, ward: 2, defense: 3, process: 4 };
const wellCosts = Object.entries(campProjects.wellhead.cost);

export const coverageRadius = (kind) =>
  buildLightRadius[kind] || facilities[kind]?.radius || ritualRadius(kind);

export function wellRestored(progress) {
  if (!progress) return false;
  for (let i = 0; i < wellCosts.length; i++) {
    const [id, cost] = wellCosts[i];
    if (!(progress[id] >= cost)) return false;
  }
  return true;
}

export function paintCoverageInfluence(
  grid,
  run,
  { mode, held, well, showPreview, x, y, scale },
) {
  const { survival } = run;
  if (mode === "auto" || mode === "influence") {
    for (const key in survival.myth.facilitiesByTile) {
      const state = survival.myth.facilitiesByTile[key];
      if (mode === "auto" && state.id !== held) continue;
      const [tx, ty] = key.split(",").map(Number);
      const layer =
        state.id === "taiping_vat" ? layerFor.water : layerFor.defense;
      grid.add(
        (tx + 0.5) * SIZE,
        (ty + 0.5) * SIZE,
        ritualRadius(state.id) * SIZE,
        layer,
      );
    }
    if (mode === "influence") {
      for (const tree of trackedSacredTrees(run.plantRegistry, survival.age)) {
        if (tree.plantId !== "shinboku_cedar") continue;
        const radius = sacredTree(tree.plantId).effect.wardRadius;
        grid.add(
          (tree.tx + 0.5) * SIZE,
          (tree.ty + 0.5) * SIZE,
          radius * SIZE,
          layerFor.ward,
        );
      }
    }
    for (const id in survival.facilityStates) {
      if (survival.facilityStates[id].hp <= 0) continue;
      const kind = survival.builds[id];
      const def = facilities[kind];
      if (!def?.radius || (mode === "auto" && kind !== held)) continue;
      const [tx, ty] = survivalCellCoordinates(id);
      grid.add(
        (tx + 0.5) * SIZE,
        (ty + 0.5) * SIZE,
        def.radius,
        layerFor[def.kind],
      );
    }
    if (well && mode === "influence") {
      grid.add(
        (run.well.x + 0.5) * SIZE,
        (run.well.y + 0.5) * SIZE,
        campProjectEffects.wellAutoRefillTiles * SIZE,
        1,
      );
    }
  }
  if (showPreview) {
    const px = (x + 0.5) * SIZE;
    const py = (y + 0.5) * SIZE;
    if (mode !== "influence" && buildLightRadius[held])
      grid.add(px, py, Math.round(buildLightRadius[held] * scale), 0);
    const def = facilities[held];
    if (mode !== "light" && def?.radius)
      grid.add(px, py, def.radius, layerFor[def.kind]);
    if (mode !== "light" && !def && ritualRadius(held))
      grid.add(
        px,
        py,
        ritualRadius(held) * SIZE,
        held === "taiping_vat" ? layerFor.water : layerFor.defense,
      );
  }
}
