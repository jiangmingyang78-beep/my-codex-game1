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

function quickStackReceipt(before, after, labels) {
  const items = [];
  for (const [id, previous] of Object.entries(before)) {
    const count = after[id] - previous;
    if (count > 0) items.push(`${labels[id]} ×${count}`);
  }
  return `Moved into chest: ${items.join(" · ")}.`;
}

export function bindChestQuickStack(deps, activeStorage, changed) {
  const { $, getState, getCraftJob } = deps;
  $("stackIntoChest").addEventListener("click", () => {
    const id = activeStorage();
    const { survival, phase } = getState();
    if (phase !== "pack" || id === null || getCraftJob()) return;
    if (facilities[survival.builds[id]].kind !== "storage") return;
    const chest = survival.facilityStates[id];
    const before = { ...chest.stock };
    const moved = stackIntoChest(
      survival.stock,
      chest.stock,
      packRules.stackSize,
    );
    if (moved) changed();

    const status = $("storageStatus");
    const saved = !status.textContent.includes(saveRetryHelp);
    const text = moved
      ? quickStackReceipt(before, chest.stock, deps.stockLabels)
      : quickStackRefusal(survival.stock, chest.stock);
    status.setAttribute("role", "status");
    status.textContent = withSaveWarning(text, saved);
  });
}
