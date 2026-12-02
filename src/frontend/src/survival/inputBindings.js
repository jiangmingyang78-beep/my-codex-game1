// @ts-check
import { bindInputCampPanels } from "./inputCampPanels.js";
import { bindInputGameControls } from "./inputGameControls.js";
import { bindInputKeyboard } from "./inputKeyboard.js";
import { bindInputMapControls } from "./inputMapControls.js";
import { bindInputPointer } from "./inputPointer.js";
import { bindInputQuickSlots } from "./inputQuickSlots.js";
import { bindInputWorldDialogs } from "./inputWorldDialogs.js";

/** @param {{ campReach: import("./inputCampPanels.js").CampReach } & Record<string, unknown>} deps */
export function bindSurvivalInputs(deps) {
  /** @type {Record<string, unknown>} */
  const bindings = {};
  for (const key of [
    "$",
    "canvas",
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
    "deliverSupplyOrder",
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
  ]) {
    bindings[key] = deps[key];
  }

  const { press } = bindInputKeyboard(bindings);
  const { updateAutoAttackButton, updateShakeButton } =
    bindInputGameControls(bindings);
  bindInputQuickSlots(bindings);
  bindInputCampPanels(bindings, deps.campReach);
  bindInputMapControls(bindings);
  const { enterWorld } = bindInputWorldDialogs(bindings);
  bindInputPointer(bindings);
  return { press, updateAutoAttackButton, updateShakeButton, enterWorld };
}
