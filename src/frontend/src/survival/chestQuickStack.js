import { facilities, packRules } from "../systems/survival/facilities.ts";
import { stackIntoChest } from "../systems/survival/packStorage.ts";
import { saveRetryHelp, withSaveWarning } from "./saveWarning.js";

export function bindChestQuickStack(deps, activeStorage, changed) {
  const { $, getState, getCraftJob } = deps;
  $("stackIntoChest").addEventListener("click", () => {
    const id = activeStorage();
    const { survival, phase } = getState();
    if (phase !== "pack" || id === null || getCraftJob()) return;
    if (facilities[survival.builds[id]].kind !== "storage") return;
    const chest = survival.facilityStates[id];
    const moved = stackIntoChest(
      survival.stock,
      chest.stock,
      packRules.stackSize,
    );
    if (moved) changed();

    const status = $("storageStatus");
    const saved = !status.textContent.includes(saveRetryHelp);
    const text = moved
      ? `Moved ${moved} ${moved === 1 ? "item" : "items"} into existing chest stacks.`
      : "Nothing moved. Only existing chest stacks with room can be topped up.";
    status.setAttribute("role", "status");
    status.textContent = withSaveWarning(text, saved);
  });
}
