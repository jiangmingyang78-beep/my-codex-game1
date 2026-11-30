import { HEIGHT, WIDTH } from "./config.js";
import { createHudOverlay } from "./hudOverlay.js";
import { createHudQuickbar } from "./hudQuickbar.js";
import { createMinimapLandmarks } from "./minimapLandmarks.js";
import { createMinimapTerrain } from "./minimapTerrain.js";
import { createSurvivalStatusHud } from "./survivalStatusHud.js";
import { makeCanvas } from "./terrainSprites.js";

export function createMinimapAndHud(deps) {
  const bindings = {};
  for (const key of [
    "$",
    "mini",
    "camp",
    "getWell",
    "altars",
    "gate",
    "wateringCanId",
    "basicStock",
    "stockLabels",
    "oreTypes",
    "plans",
    "technologies",
    "itemValue",
    "DAY_SECONDS",
    "getState",
    "setPhase",
    "clearGameplayInput",
    "cancelCraft",
    "clearPointer",
    "writeSave",
    "sound",
    "loadout",
    "maxHealth",
    "updateGearHud",
    "renderAdventureQuests",
    "adventureMini",
    "paintNightForecast",
    "worldCell",
    "terrainTile",
    "biomeAt",
    "veinAt",
    "ecologyBiome",
    "habitatSummary",
    "unlockProblem",
    "availablePlanCost",
    "costLabel",
    "stockCanPay",
    "quickItem",
    "getFishingSpots",
  ]) {
    bindings[key] = deps[key];
  }

  const miniLayer = makeCanvas(WIDTH * 3, HEIGHT * 3);
  const miniLayerCtx = miniLayer.getContext("2d");
  const campMapMark = { ...bindings.camp, kind: "camp" };
  const ui = { activeQuickSlot: 0, chosenPlan: "floor", quickbarUI: "" };
  const overlay = createHudOverlay(bindings);
  const quickbar = createHudQuickbar(
    bindings,
    ui,
    () => status.survivalHud(),
    () => deps.cancelPointerAction(),
  );
  const status = createSurvivalStatusHud(bindings, ui, quickbar.paintQuickbar);
  const landmarks = createMinimapLandmarks(bindings, campMapMark, () =>
    map.drawMini(),
  );
  const map = createMinimapTerrain(
    bindings,
    miniLayer,
    miniLayerCtx,
    landmarks.drawLandmarks,
  );
  return {
    ...overlay,
    ...quickbar,
    survivalHud: status.survivalHud,
    encounterMarks: landmarks.encounterMarks,
    paintLandmarkControls: landmarks.paintLandmarkControls,
    drawLandmarks: landmarks.drawLandmarks,
    updateMiniLayer: map.updateMiniLayer,
    drawMini: map.drawMini,
    saveLandmarkTarget: landmarks.saveLandmarkTarget,
    invalidateMiniLayer: map.invalidateMiniLayer,
    setSelectedOre: map.setSelectedOre,
    getActiveQuickSlot: () => ui.activeQuickSlot,
    setActiveQuickSlot: (slot) => {
      ui.activeQuickSlot = slot;
    },
    getChosenPlan: () => ui.chosenPlan,
    setChosenPlan: (plan) => {
      ui.chosenPlan = plan;
    },
    resetHudState: () => {
      ui.activeQuickSlot = 0;
      ui.chosenPlan = "floor";
      ui.quickbarUI = "";
    },
    clearSurvivalUiCache: status.clearSurvivalUiCache,
  };
}
