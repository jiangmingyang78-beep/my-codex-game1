import { generateLegacyTerrain } from "../systems/survival/legacySurvivalGen.ts";
import {
  applyClassicSurvivalTerrain,
  carveCampPassages,
} from "../systems/survival/survivalWorldGen.ts";
import { campReturnWoodLoss } from "./config.js";
import { withSaveWarning } from "./saveWarning.js";
import { entryImports } from "./survivalEntryImports.js";
import { terrainOverride } from "./worldGridPersistence.js";

const {
  readCrossModeUnlocks,
  readWinterNeeds,
  winterPhase,
  cellCoordinates,
  cellKey: cellKeyFor,
  inOriginalMap,
  createSurvivalWorld,
  generateCoreSurvivalTerrain,
  point,
} = entryImports;

export function createSurvivalEntryModes(run) {
  function resetTerrain(savedHero) {
    run.obstacleVersion++;
    run.rainArt.clear();
    run.resetEncounterTracking();
    clearTimeout(run.discoveryTimer);
    run.$("encounterToast").hidden = true;
    const { seed, generationDensity, generationVersion } = run.survival;
    const density = generationDensity ?? run.tuning.resourceDensity;
    run.seededWorld =
      seed !== null && generationVersion >= 2
        ? createSurvivalWorld(
            seed,
            density,
            generationVersion >= 3,
            generationVersion,
          )
        : null;
    run.snowTracks.length = 0;
    run.biomeGrid = null;
    run.survivalBaseTerrain = null;
    run.chunks.clear();
    run.removedResources.clear();
    run.resetActiveChunk();
    run.clearRaidPaths();
    run.resetEcologyState();
    run.survivalRoads.clear();
    run.invalidateHeatSources();
    run.clearEdgeCache();
    run.invalidateMiniLayer();
    run.clearVisibleCells();
    run.resetCampCritters(run.survival.critterWorkClock);
    run.campfireToast.clear();
    run.resetVisitorRetry();
    run.$("visitorOffer").hidden = true;
    if (seed === null) {
      applyClassicSurvivalTerrain(run.world, run.baseWorld);
    } else {
      const generated = run.seededWorld
        ? generateCoreSurvivalTerrain(seed, density, run.seededWorld)
        : generateLegacyTerrain(seed, run.tuning.resourceDensity);
      for (const [y, row] of generated.tiles.entries()) run.world[y] = row;
      run.biomeGrid = generated.regions;
      run.survivalRoads = generated.trail;
    }
    if (!run.seededWorld)
      carveCampPassages(run.world, run.groundTile, run.camp);
    run.survivalBaseTerrain = run.world.map((row) => row.slice());
    for (const id of run.survival.removed) {
      const [x, y] = cellCoordinates(id);
      run.removedResources.add(String(id));
      run.obstacleVersion++;
      if (inOriginalMap(x, y))
        run.world[y][x] =
          terrainOverride(run.survival, cellKeyFor(x, y)) ??
          run.groundTile(x, y);
    }
    run.initIceFishing(savedHero);
  }

  function makeDefaultSurvival(preset) {
    return run.saveHelperMakeSurvival(Number(run.getActiveWorld()), preset);
  }

  function modeMenu() {
    run.menuReturnPhase = run.phase;
    run.cancelCraft();
    run.writeSave();
    run.phase = "menu";
    run.clearGameplayInput();
    run.$("pause").disabled = true;
    run.$("eyebrow").textContent = "EMBERWOOD";
    run.$("overlayTitle").textContent = "Switch modes";
    run.$("overlayText").textContent =
      "Return to the title to start Adventure, or keep playing Survival.";
    run.$("primary").textContent = "Return to title";
    run.$("overlay").hidden = false;
    run.$("survivalStart").hidden = false;
    run.$("survivalStart").focus();
  }

  function continueSurvival() {
    if (run.phase !== "menu") return;
    if (run.menuReturnPhase === "lost") {
      run.finish(false);
      return;
    }
    run.resumeFromOverlay();
    run.$("modeMenu").focus();
  }

  function refreshCrossModeUnlocks() {
    run.crossModeUnlocks = readCrossModeUnlocks();
    if (!run.survival) return;
    run.clearSurvivalUiCache();
    run.survivalHud();
    if (run.phase === "pack") run.paintPack();
  }
  function respawnSurvival() {
    Object.assign(run.player, point(5, 16));
    run.player.hp = run.maxHealth();
    run.player.hurt = 0;
    Object.assign(run.survival, readWinterNeeds({}));
    run.survival.hunger = 72;
    const wood = campReturnWoodLoss(run.survival.stock.wood);
    run.survival.stock.wood -= wood;
    if (run.survival.raid.stage === "active")
      run.survival.raid.stage = "expired";
    run.clearNightThreats(true);
    run.emberBrazierTime = 0;
    run.phase = "play";
    run.$("overlay").hidden = true;
    run.$("pause").disabled = false;
    run.$("pause").focus({ preventScroll: true });
    run.keys.clear();
    run.updateCampShelter(
      0,
      winterPhase(run.dailyClock, run.dayTime) === "night",
      false,
    );
    run.renderHud();
    const saved = run.writeSave();
    const message = `Back at camp. Crops and buildings are safe. ${wood ? `Lost ${wood} Wood.` : "No Wood lost."}`;
    run.setMessage(withSaveWarning(message, saved));
  }
  return {
    resetTerrain,
    makeDefaultSurvival,
    modeMenu,
    continueSurvival,
    refreshCrossModeUnlocks,
    respawnSurvival,
  };
}
