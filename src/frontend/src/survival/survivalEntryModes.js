import { campReturnWoodLoss } from "./campReturnWoodLoss.js";
import { entryImports } from "./survivalEntryImports.js";

const {
  readCrossModeUnlocks,
  readWinterNeeds,
  generateLegacyTerrain,
  winterPhase,
  cellCoordinates,
  inOriginalMap,
  applyClassicSurvivalTerrain,
  carveCampPassages,
  createSurvivalWorld,
  generateCoreSurvivalTerrain,
  MAX_HP,
  point,
} = entryImports;

export function createSurvivalEntryModes(run) {
  function resetTerrain(savedHero) {
    run.obstacleVersion++;
    run.rainArt.clear();
    run.resetEncounterTracking();
    clearTimeout(run.discoveryTimer);
    run.$("encounterToast").hidden = true;
    run.seededWorld =
      run.survival.seed !== null &&
      [2, 3].includes(run.survival.generationVersion)
        ? createSurvivalWorld(
            run.survival.seed,
            run.survival.generationDensity ?? run.tuning.resourceDensity,
            run.survival.generationVersion === 3,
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
    if (run.survival.seed !== null) {
      const generated = run.seededWorld
        ? generateCoreSurvivalTerrain(
            run.survival.seed,
            run.tuning.resourceDensity,
            run.seededWorld,
          )
        : generateLegacyTerrain(run.survival.seed, run.tuning.resourceDensity);
      for (const [y, row] of generated.tiles.entries()) run.world[y] = row;
      run.biomeGrid = generated.regions;
      run.survivalRoads = generated.trail;
    } else {
      applyClassicSurvivalTerrain(run.world, run.baseWorld);
    }
    // The four passages connect old save coordinates to the streamed terrain.
    if (!run.seededWorld)
      carveCampPassages(run.world, run.groundTile, run.camp);
    run.survivalBaseTerrain = run.world.map((row) => row.slice());
    for (const id of run.survival.removed) {
      const [x, y] = cellCoordinates(id);
      run.removedResources.add(String(id));
      run.obstacleVersion++;
      if (inOriginalMap(x, y)) run.world[y][x] = run.groundTile(x, y);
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
    const overlayTitle = run.$("overlayTitle");
    void overlayTitle;
    run.$("eyebrow").textContent = "EMBERWOOD";
    run.$("overlayTitle").textContent = "Switch modes";
    run.$("overlayText").textContent =
      "Go to adventure mode or continue operating the current camp.";
    run.$("primary").textContent = "Adventure Mode";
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
    run.player.hp = MAX_HP;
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
    run.writeSave();
    run.setMessage(
      `Back at camp. Crops and buildings are safe. ${wood ? `Lost ${wood} Wood.` : "No Wood lost."}`,
    );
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
