import { bindInputCampPanels } from "./inputCampPanels.js";
import { bindInputGameControls } from "./inputGameControls.js";
import { bindInputKeyboard } from "./inputKeyboard.js";
import { bindInputMapControls } from "./inputMapControls.js";
import { bindInputPointer } from "./inputPointer.js";
import { bindInputQuickSlots } from "./inputQuickSlots.js";
import { bindInputWorldDialogs } from "./inputWorldDialogs.js";

export function bindSurvivalInputs(deps) {
  const bindings = {};
  for (const key of [
    "$",
    "canvas",
    "getSurvivalCamp",
    "keys",
    "autoAttackKey",
    "terrainContent",
    "oreTypes",
    "getState",
    "setPhase",
    "setMuted",
    "setAutoAttackEnabled",
    "setShakeEnabled",
    "setReducedMotion",
    "setAttackBuffer",
    "setInteractionBuffered",
    "clearDiscoveryTimer",
    "continueSurvival",
    "togglePause",
    "respawnSurvival",
    "modeMenu",
    "openTechTree",
    "closeTechTree",
    "paintTechTree",
    "researchTechnology",
    "contributeCampProject",
    "openGear",
    "equipItem",
    "openPack",
    "beginCraft",
    "cancelCraft",
    "consumeProvision",
    "exchangeFishingFind",
    "selectQuickSlot",
    "placementOptions",
    "heldMaterial",
    "heldTool",
    "cancelPointerAction",
    "setChosenPlan",
    "closeBlueprintMenu",
    "editableQuickSlot",
    "getPackQuickSlot",
    "setPackQuickSlot",
    "paintPackQuickbar",
    "assignQuickSlot",
    "eat",
    "writeSave",
    "survivalHud",
    "invalidateHeatSources",
    "invalidateMiniLayer",
    "setSelectedOre",
    "drawMini",
    "paintNightForecast",
    "paintVisitorOffer",
    "cancelCampRaid",
    "nearIceFishingSpot",
    "fishAt",
    "nearNightVisitor",
    "feedNightGuest",
    "openWorldPicker",
    "validWorldId",
    "changeMode",
    "seedFromText",
    "worldCell",
    "saveLandmarkTarget",
    "paintLandmarkControls",
    "clearGameplayInput",
    "canvasTile",
    "tappedTerrainAction",
    "getCraftJob",
    "getPointerPress",
    "setPointerPress",
    "setMousePosition",
    "setPointerSelection",
    "refreshCrossModeUnlocks",
    "unlockAudio",
  ]) {
    bindings[key] = deps[key];
  }

  const { press } = bindInputKeyboard(bindings);
  const { updateAutoAttackButton, updateShakeButton } =
    bindInputGameControls(bindings);
  bindInputQuickSlots(bindings);
  bindInputCampPanels(bindings, (cell) => deps.canReachCell(cell));
  bindInputMapControls(bindings);
  const { enterWorld } = bindInputWorldDialogs(bindings);
  bindInputPointer(bindings);
  return { press, updateAutoAttackButton, updateShakeButton, enterWorld };
}
