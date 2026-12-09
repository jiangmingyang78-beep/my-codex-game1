import {
  clearMachineOutput,
  readContainerDirection,
} from "../core/machineProcessing.ts";
import {
  automationRules,
  facilities,
  packRules,
} from "../systems/survival/facilities.ts";
import { syncPack } from "../systems/survival/packStorage.ts";
import { survivalCellCoordinates } from "../systems/survival/survivalBiomes.ts";
import { saveRetryHelp, withSaveWarning } from "./saveWarning.js";
import { automationFor } from "./survivalAutomation.js";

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
    const stock = { ...survival.stock };
    const count = recipes[def.recipe].count;
    stock[def.recipe] += count;
    const { slots, stackSize } = packRules;
    const capacity = syncPack(
      survival.packSlots,
      survival.stock,
      slots,
      stackSize,
    ).length;
    if (
      syncPack(survival.packSlots, stock, slots, stackSize).length > capacity
    ) {
      $("packStatus").textContent =
        "Make room in your pack to collect the output.";
      return;
    }
    const restoreFocus = collect.ownerDocument.activeElement === collect;
    survival.stock[def.recipe] = stock[def.recipe];
    clearMachineOutput(state);
    changed();
    const status = $("storageStatus");
    if (status.textContent === saveRetryHelp) {
      status.setAttribute("role", "status");
      status.textContent = withSaveWarning(
        `Collected ${stockLabels[def.recipe]} ×${count} into your pack.`,
        false,
      );
    }
    if (restoreFocus) $("closePack").focus();
  });

  return function paint(state, def) {
    const storage = def.kind === "storage";
    label.hidden = !storage;
    help.hidden = !storage;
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
    collect.hidden = def.kind !== "process" || state.job !== "ready";
    if (!collect.hidden)
      collect.textContent = `Collect ${stockLabels[def.recipe]} ×${recipes[def.recipe].count}`;
  };
}
