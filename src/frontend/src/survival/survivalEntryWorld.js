// @ts-check
import { entryImports } from "./survivalEntryImports.js";
import { stateView, wireDeps } from "./survivalWireHelper.js";

const {
  MobPool,
  createSurvivalLighting,
  createSurvivalParticles,
  createTerrainSprites,
  createWorldMap,
} = entryImports;

/**
 * @param {import("./survivalEntryStages").SurvivalEntryWithSurface} run
 * @param {import("../game/textures/survivalTreeArt").TreeSheet | null} [treeSheet]
 * @param {import("../game/textures/survivalStructureArt").StructureSheet | null} [structureSheet]
 */
export function wireSurvivalWorld(
  run,
  treeSheet = null,
  structureSheet = null,
) {
  run.paintElementRect = (color, x, y, w, h) =>
    run.rect(`#${color.toString(16).padStart(6, "0")}`, x, y, w, h);
  run.nightMobPool = new MobPool(32, () => ({}));
  run.nightSerial = 0;
  run.spawnView = () => ({
    x: run.camera.x,
    y: run.camera.y,
    width: run.canvas.width,
    height: run.canvas.height,
  });

  const getters = {
    getCamera: () => run.camera,
    getLighting: () => run.lighting,
    getTick: () => run.tick,
  };

  Object.assign(
    run,
    createSurvivalLighting(wireDeps(run, ["survivalHeatSources"], getters)),
  );

  const particleState = stateView(run, { wildlife: () => run.getWildlife() });
  Object.assign(
    run,
    createSurvivalParticles(
      wireDeps(run, ["rect", "foliageAround", "containsTile", "biomeAt"], {
        ...getters,
        mode: "survival",
        ambientScale: () => run.ambientQuality,
        getState: () => particleState,
      }),
    ),
  );

  Object.assign(
    run,
    createTerrainSprites(
      wireDeps(
        run,
        ["containsTile", "terrainTile", "biomeAt", "iceFishingSpotAt"],
        { getTick: () => run.tick, treeSheet, structureSheet },
      ),
    ),
  );

  Object.assign(
    run,
    createWorldMap(
      wireDeps(run, ["ecologyBiome", "campProjectDone"], { mode: "survival" }),
    ),
  );
}
