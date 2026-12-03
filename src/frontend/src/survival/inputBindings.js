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
  const { press } = bindInputKeyboard(deps);
  const { updateAutoAttackButton, updateShakeButton } =
    bindInputGameControls(deps);
  bindInputQuickSlots(deps);
  bindInputCampPanels(deps, deps.campReach);
  bindInputMapControls(deps);
  const { enterWorld } = bindInputWorldDialogs(deps);
  bindInputPointer(deps);
  return { press, updateAutoAttackButton, updateShakeButton, enterWorld };
}
