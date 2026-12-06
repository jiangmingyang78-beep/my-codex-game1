import { winterPhase } from "../systems/survival/rhythm.js";
import { createEcologyAndWildlife } from "./ecologyAndWildlife.js";
import { stateView, wireDeps } from "./survivalWireHelper.js";

export function wireSurvivalEcology(
  run,
  oreSheet,
  rockSheet = /** @type {import("../game/textures/survivalRockArt").RockSheet | null} */ (
    null
  ),
) {
  // Readers destructure live state; only wildlife needs the phase.
  const state = stateView(run, {
    phaseOfDay: () =>
      winterPhase(run.dailyClock, run.survival.age % run.DAY_SECONDS),
  });
  Object.assign(
    run,
    createEcologyAndWildlife(
      wireDeps(
        run,
        [
          "validCell",
          "clearAt",
          "containsTile",
          "terrainTile",
          "biomeAt",
          "survivalChunk",
          "isSurvivalNearWater",
          "getSurvivalTerrainTag",
          "worldCell",
          "featureAt",
          "cellOverlaps",
          "clearVisibleCells",
          "heldQuickItem",
          "say",
          "sparks",
          "sound",
          "spawnView",
        ],
        {
          oreSheet,
          rockSheet,
          getState: () => state,
          incrementObstacleVersion: () => {
            run.obstacleVersion++;
          },
        },
      ),
    ),
  );
}
