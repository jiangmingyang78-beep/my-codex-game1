import { facilities, packRules } from "../systems/survival/facilities.ts";
import { stackIntoChest } from "../systems/survival/packStorage.ts";
import { saveRetryHelp, withSaveWarning } from "./saveWarning.js";

function quickStackRefusal(stock, chest) {
  const stocked = Object.keys(chest).filter((item) => chest[item] > 0);
  if (!stocked.length)
    return "Nothing moved. Chest is empty. Deposit an item to start a stack.";
  return stocked.some((item) => stock[item] > 0)
    ? "Nothing moved. Matching chest stacks are full."
    : "Nothing moved. No pack items match this chest.";
}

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
      : quickStackRefusal(survival.stock, chest.stock);
    status.setAttribute("role", "status");
    status.textContent = withSaveWarning(text, saved);
  });
}
