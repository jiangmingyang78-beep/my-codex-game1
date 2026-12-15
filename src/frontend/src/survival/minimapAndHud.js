import { HEIGHT, WIDTH } from "./config.js";
import { createHudOverlay } from "./hudOverlay.js";
import { createHudQuickbar } from "./hudQuickbar.js";
import { createMinimapLandmarks } from "./minimapLandmarks.js";
import { createMinimapTerrain } from "./minimapTerrain.js";
import { createSurvivalStatusHud } from "./survivalStatusHud.js";
import { makeCanvas } from "./terrainSprites.js";

export function createMinimapAndHud(deps) {
  const miniLayer = makeCanvas(WIDTH * 3, HEIGHT * 3);
  const miniLayerCtx = miniLayer.getContext("2d");
  const campMapMark = { ...deps.camp, kind: "camp" };
  const ui = { activeQuickSlot: 0, chosenPlan: "floor", paintedQuickSlot: -1 };
  const overlay = createHudOverlay(deps);
  const quickbar = createHudQuickbar(
    deps,
    ui,
    () => status.survivalHud(),
    () => deps.cancelPointerAction(),
  );
  const status = createSurvivalStatusHud(deps, ui, quickbar.paintQuickbar);
  const landmarks = createMinimapLandmarks(deps, campMapMark, () =>
    map.drawMini(),
  );
  const map = createMinimapTerrain(
    deps,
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
      ui.paintedQuickSlot = -1;
    },
    clearSurvivalUiCache: status.clearSurvivalUiCache,
  };
}
