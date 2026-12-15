import { bundleBlueprintProblem } from "../systems/survival/campProjects.ts";
import {
  getFertilizerDef,
  getPlantBySeed,
} from "../systems/survival/plantSystem.ts";
import { WATER_CAPACITY } from "./config.js";
import { itemIcon } from "./itemSprites.js";
import { materialShortfall } from "./materialShortfall.js";

export function createHudQuickbar(deps, ui, survivalHud, cancelPointerAction) {
  const {
    $,
    wateringCanId,
    plans,
    stockLabels,
    getState,
    unlockProblem,
    availablePlanCost,
    costLabel,
    stockCanPay,
    quickItem,
  } = deps;

  function heldQuickItem() {
    const { survival } = getState();
    return quickItem(survival?.quickbar[ui.activeQuickSlot]);
  }

  function heldTool() {
    const item = heldQuickItem();
    if (item?.id === wateringCanId) return "water";
    if (item?.key === "seed") return "seed";
    if (getPlantBySeed(item?.key)) return "plant";
    return getFertilizerDef(item?.key) ? "fertilize" : "hand";
  }

  function placementOptions(material) {
    return material
      ? Object.entries(plans).filter(
          ([, plan]) => plan.cost[material] || plan.alternative?.[material],
        )
      : [];
  }

  const optionsByMaterial = new Map();
  function cachedPlacementOptions(material) {
    let options = optionsByMaterial.get(material);
    if (!options) {
      options = placementOptions(material);
      optionsByMaterial.set(material, options);
    }
    return options;
  }

  function heldMaterial() {
    const material = heldQuickItem()?.key;
    return material && cachedPlacementOptions(material).length
      ? material
      : null;
  }

  function selectQuickSlot(index) {
    const { mode, phase, survival } = getState();
    if (
      mode !== "survival" ||
      phase !== "play" ||
      !survival ||
      index < 0 ||
      index >= survival.quickbar.length
    ) {
      return;
    }
    cancelPointerAction();
    ui.activeQuickSlot = index;
    survivalHud();
  }

  const quickItemStockKey = (entry) =>
    entry.id === wateringCanId ? "water" : entry.key;

  function quickItemCount(entry) {
    const { survival } = getState();
    return survival.stock[quickItemStockKey(entry)];
  }

  function quickSlotMarkup(selected, editing = false) {
    const { survival } = getState();
    return survival.quickbar
      .map((id, index) => {
        const entry = quickItem(id);
        const count = entry ? quickItemCount(entry) : null;
        const isHand = index === 0;
        const slotNumber = index + 1;
        const hasCount = count !== null;
        const water =
          entry && entry.id === wateringCanId
            ? `${count}/${WATER_CAPACITY}`
            : null;
        const name = isHand ? "Hand" : (entry?.name ?? "Empty slot");
        const icon = isHand
          ? itemIcon("hand")
          : entry
            ? itemIcon(quickItemStockKey(entry))
            : '<span class="empty-slot" aria-hidden="true">·</span>';
        const status =
          water !== null ? ` · Water ${water}` : hasCount ? ` ×${count}` : "";
        const label = `${slotNumber} · ${name}${status}`;
        const emptyClass = count === 0 ? " is-empty-stock" : "";
        const editAttrs = editing
          ? isHand
            ? " disabled"
            : id
              ? ' draggable="true"'
              : ""
          : "";
        const lookup = entry ? ` data-lookup-item="${entry.key}"` : "";
        return `<button type="button" class="quick-slot${emptyClass}" data-quick-slot="${index}" aria-pressed="${index === selected}" aria-label="${label}" title="${label}"${lookup}${editAttrs}><kbd aria-hidden="true">${slotNumber}</kbd>${icon}${!hasCount ? "" : `<span class="slot-count" aria-hidden="true">${water ?? count}</span>`}</button>`;
      })
      .join("");
  }
  const paintedIds = [];
  const paintedCounts = [];
  function paintQuickbar() {
    const { survival } = getState();
    const { quickbar, stock } = survival;
    const { activeQuickSlot: active, paintedQuickSlot: prior } = ui;
    let repaint = prior < 0 || paintedIds.length !== quickbar.length;
    for (let i = 0; i < quickbar.length; i++) {
      const id = quickbar[i];
      const entry = quickItem(id);
      const count = entry ? stock[quickItemStockKey(entry)] : null;
      if (id === paintedIds[i] && count === paintedCounts[i]) continue;
      paintedIds[i] = id;
      paintedCounts[i] = count;
      repaint = true;
    }
    if (repaint) {
      paintedIds.length = quickbar.length;
      paintedCounts.length = quickbar.length;
      const slots = $("quickSlots");
      const focused = document.activeElement;
      const focusedIndex =
        focused?.parentElement === slots
          ? focused.dataset.quickSlot
          : undefined;
      ui.paintedQuickSlot = active;
      slots.innerHTML = quickSlotMarkup(active);
      if (focusedIndex !== undefined) {
        slots
          .querySelector(`[data-quick-slot="${focusedIndex}"]`)
          ?.focus({ preventScroll: true });
      }
    } else if (prior !== active) {
      const { children } = $("quickSlots");
      children[prior]?.setAttribute("aria-pressed", "false");
      children[active]?.setAttribute("aria-pressed", "true");
      ui.paintedQuickSlot = active;
    }
    const material = heldMaterial();
    $("buildControls").hidden = !material;
    if (!material) {
      closeBlueprintMenu();
      return;
    }
    const options = cachedPlacementOptions(material);
    if (!options.some(([key]) => key === ui.chosenPlan)) {
      ui.chosenPlan = options[0][0];
    }
    syncBlueprintMenu(material, options);
    const plan = plans[ui.chosenPlan];
    const cost = availablePlanCost(plan, material);
    let text =
      bundleBlueprintProblem(
        survival.bundleProgress,
        survival.campProjects,
        ui.chosenPlan,
      ) || unlockProblem(plan.tech, plan.metaUnlock);
    if (!text) {
      const label = costLabel(cost);
      text = stockCanPay(cost)
        ? label
        : `${label}  ·  ${materialShortfall(cost, survival.stock, stockLabels) || "Not enough"}`;
    }
    const price = $("buildCost");
    if (price.textContent !== text) price.textContent = text;
  }

  function closeBlueprintMenu() {
    $("blueprintList").hidden = true;
    $("blueprintBtn").setAttribute("aria-expanded", "false");
  }

  let shownMaterial;
  let shownPlan;
  function syncBlueprintMenu(material, options) {
    const select = $("blueprint");
    const list = $("blueprintList");
    const plan = ui.chosenPlan;
    if (material !== shownMaterial) {
      select.innerHTML = options
        .map(
          ([key, option]) => `<option value="${key}">${option.name}</option>`,
        )
        .join("");
      list.innerHTML = Array.from(
        select.options,
        (option) =>
          `<li role="option" tabindex="-1" data-plan="${option.value}" aria-selected="${option.value === plan}">${option.textContent}</li>`,
      ).join("");
    } else if (plan !== shownPlan) {
      list
        .querySelector('[aria-selected="true"]')
        ?.setAttribute("aria-selected", "false");
      list
        .querySelector(`[data-plan="${plan}"]`)
        ?.setAttribute("aria-selected", "true");
    }
    if (material !== shownMaterial || plan !== shownPlan) {
      select.value = plan;
      $("blueprintBtn").textContent =
        select.selectedOptions[0]?.textContent ?? "";
      shownMaterial = material;
      shownPlan = plan;
    }
  }

  return {
    heldQuickItem,
    heldTool,
    placementOptions,
    heldMaterial,
    selectQuickSlot,
    quickItemCount,
    quickSlotMarkup,
    paintQuickbar,
    closeBlueprintMenu,
  };
}
