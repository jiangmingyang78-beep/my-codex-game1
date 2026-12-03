import {
  clearMachineOutput,
  readContainerDirection,
} from "../core/machineProcessing.ts";
import { facilities, packRules } from "../systems/survival/facilities.ts";
import { syncPack } from "../systems/survival/packStorage.ts";

export function bindStorageAutomation(deps, activeStorage, changed) {
  const { $, getState, getCraftJob, recipes, stockLabels } = deps;
  const select = $("storageDirection");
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
    stock[def.recipe] += recipes[def.recipe].count;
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
    survival.stock[def.recipe] = stock[def.recipe];
    clearMachineOutput(state);
    changed();
  });

  return function paint(state, def) {
    const storage = def.kind === "storage";
    $("storageDirectionLabel").hidden = !storage;
    if (storage) select.value = readContainerDirection(state.direction);
    collect.hidden = def.kind !== "process" || state.job !== "ready";
    if (!collect.hidden)
      collect.textContent = `Collect ${stockLabels[def.recipe]} ×${recipes[def.recipe].count}`;
  };
}
