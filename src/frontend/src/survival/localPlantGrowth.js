import {
  frontierGrowth,
  frontierHabitat,
} from "../systems/survival/frontierEcology.ts";
import { winterPhase } from "../systems/survival/rhythm.js";
import { activeFrontierVisits } from "./frontierWildlife.js";
import { growNearSacredTrees } from "./mythTreeRuntime.js";

export function createLocalPlantGrowth(run) {
  const sampled = new WeakMap();
  let visits = [];
  function sampleFrontierVisits() {
    visits = run.seededWorld
      ? activeFrontierVisits(run.getWildlife(), run.worldCell)
      : [];
  }
  function localPlantGrowth(plant) {
    const { seededWorld, dailyClock, dayTime, weatherMods } = run;
    const myth = growNearSacredTrees(
      run,
      plant.tx,
      plant.ty,
      winterPhase(dailyClock, dayTime) === "night",
      plant.wild,
    );
    if (!seededWorld) return myth;
    let location = sampled.get(plant);
    if (!location) {
      const pos = { x: plant.tx, y: plant.ty };
      location = {
        pos,
        habitat: frontierHabitat(seededWorld.getTileMeta(pos.x, pos.y).biomeId),
      };
      sampled.set(plant, location);
    }
    return location.habitat
      ? myth *
          frontierGrowth(
            location.habitat,
            plant.plantId,
            weatherMods,
            location.pos,
            visits,
          )
      : myth;
  }
  return { localPlantGrowth, sampleFrontierVisits };
}
