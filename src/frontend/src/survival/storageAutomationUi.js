import {
  clearMachineOutput,
  readContainerDirection,
} from "../core/machineProcessing.ts";
import { automationRules, facilities } from "../systems/survival/facilities.ts";
import { survivalCellCoordinates } from "../systems/survival/survivalBiomes.ts";
import { saveRetryHelp, withSaveWarning } from "./saveWarning.js";
import { automationFor } from "./survivalAutomation.js";
import { tradeSlotShortfall } from "./tradeCapacity.js";

const directionHelp = {
  input: "Supplies ingredients only.",
  output: "Receives finished items only.",
  both: "Supplies ingredients and receives finished items.",
};

export function bindStorageAutomation(deps, activeStorage, changed) {
  const { $, getState, getCraftJob, recipes, stockLabels } = deps;
  const select = $("storageDirection");
  const label = $("storageDirectionLabel");
  const help = select.ownerDocument.createElement("p");
  help.id = "storageAutomationHelp";
  label.after(help);
  const describedBy = select.getAttribute("aria-describedby");
  select.setAttribute(
    "aria-describedby",
    describedBy ? `${describedBy} ${help.id}` : help.id,
  );
  const collect = $("storageCollectOutput");
  collect.setAttribute("aria-describedby", help.id);

  function proposedOutput(survival, recipe) {
    const stock = { ...survival.stock };
    stock[recipe] += recipes[recipe].count;
    return stock;
  }

  function current() {
    const id = activeStorage();
    const { phase, survival } = getState();
    if (id === null || phase !== "pack" || getCraftJob()) return;
    return {
      survival,
      state: survival.facilityStates[id],
      def: facilities[survival.builds[id]],
    };
  }

  select.addEventListener("change", () => {
    const entry = current();
    if (entry?.def.kind !== "storage") return;
    entry.state.direction = readContainerDirection(select.value);
    changed();
  });

  collect.addEventListener("click", () => {
    const entry = current();
    if (entry?.def.kind !== "process" || entry.state.job !== "ready") return;
    const { survival, state, def } = entry;
    const stock = proposedOutput(survival, def.recipe);
    const count = recipes[def.recipe].count;
    const output = `${stockLabels[def.recipe]} ×${count}`;
    const status = $("storageStatus");
    if (tradeSlotShortfall(survival, stock) > 0) {
      status.setAttribute("role", "status");
      status.textContent = `Pack is full. ${output} is still in the machine.`;
      return;
    }
    const restoreFocus = collect.ownerDocument.activeElement === collect;
    survival.stock[def.recipe] = stock[def.recipe];
    clearMachineOutput(state);
    changed();
    const saved = status.textContent !== saveRetryHelp;
    status.setAttribute("role", "status");
    status.textContent = withSaveWarning(
      `Collected ${output} into your pack.`,
      saved,
    );
    if (restoreFocus) $("closePack").focus();
  });

  return function paint(state, def) {
    const storage = def.kind === "storage";
    const ready = def.kind === "process" && state.job === "ready";
    label.hidden = !storage;
    help.hidden = !storage && !ready;
    if (storage) {
      const direction = readContainerDirection(state.direction);
      select.value = direction;
      const id = activeStorage();
      const { survival } = getState();
      const count =
        id === null
          ? 0
          : (automationFor(survival).topology.at(...survivalCellCoordinates(id))
              ?.machines.length ?? 0);
      const floor = deps.plans[automationRules.connector].name;
      const text = count
        ? `Connected to ${count} ${count === 1 ? "processor" : "processors"}. ${directionHelp[direction]}`
        : `No processor connected. Share an edge with one or join them with ${floor} tiles.`;
      if (help.textContent !== text) help.textContent = text;
    }
    collect.hidden = !ready;
    if (ready) {
      const { survival } = getState();
      const missing = tradeSlotShortfall(
        survival,
        proposedOutput(survival, def.recipe),
      );
      const message = missing
        ? `Need ${missing} more pack ${missing === 1 ? "slot" : "slots"} to collect this output.`
        : "Your pack has room for this output.";
      if (help.textContent !== message) help.textContent = message;
      collect.textContent = `Collect ${stockLabels[def.recipe]} ×${recipes[def.recipe].count}`;
    }
  };
}
