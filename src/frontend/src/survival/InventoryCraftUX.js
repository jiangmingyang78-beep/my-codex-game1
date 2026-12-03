import {
  canProcess,
  facilities,
  packRules,
} from "../systems/survival/facilities.ts";
import {
  splitStack,
  stackIntoChest,
  syncPack,
} from "../systems/survival/packStorage.ts";
import { itemIcon } from "./itemSprites.js";
import { bindPackSplitInput, packCell } from "./packSplitInput.js";
import { bindStorageAutomation } from "./storageAutomationUi.js";

export const lookupAttr = (id) => `data-lookup-item="${id}"`;

export function createInventoryCraftUX(deps) {
  const {
    $,
    stockLabels,
    recipes,
    plans,
    getState,
    getCraftJob,
    writeSave,
    survivalHud,
  } = deps;
  const pack = $("packStackSlots");
  const chest = $("storageSlots");
  const container = $("storagePanel");
  let storageId = null;
  let held = null;
  let splitTargets = null;
  const toolbar = $("packTouchActions");
  const splitButton = $("packTouchSplit");
  const cancelButton = $("packTouchCancel");
  const deposit = $("packTouchDeposit");
  let selectedRecipe = null;
  const paintAutomation = bindStorageAutomation(deps, () => storageId, changed);

  function reset(id = null) {
    storageId = id;
    held = splitTargets = selectedRecipe = null;
  }

  function craftSlots(id) {
    selectedRecipe = id;
    const { stock } = getState().survival;
    const tray = $("craftSlots");
    tray.innerHTML = id
      ? Object.entries(recipes[id].cost)
          .map(([item, need]) => {
            const missing = Math.max(0, need - stock[item]);
            return `<li class="craft-slot${missing ? " craft-slot-missing" : ""}" ${lookupAttr(item)} aria-label="${stockLabels[item]}, need ${need}, missing ${missing}">${itemIcon(item)}<span>${stockLabels[item]} ×${need}</span>${missing ? `<b>−${missing}</b>` : ""}</li>`;
          })
          .join("")
      : "";
  }

  function slotsFor(survival) {
    survival.packSlots = syncPack(
      survival.packSlots,
      survival.stock,
      packRules.slots,
      packRules.stackSize,
    );
    return survival.packSlots;
  }

  function paintSlots() {
    const { survival } = getState();
    const slots = slotsFor(survival);
    splitTargets = null;
    if (held !== null && !slots[held]) held = null;
    pack.innerHTML = slots
      .map(
        (slot, i) =>
          `<button type="button" data-pack-cell="${i}" aria-pressed="${i === held}" aria-label="${slot ? `${stockLabels[slot.id]} ×${slot.count}` : `Empty slot ${i + 1}`}" ${slot ? lookupAttr(slot.id) : ""}>${slot ? `${itemIcon(slot.id)}<b>${slot.count}</b>` : ""}</button>`,
      )
      .join("");
    container.hidden = storageId === null;
    if (storageId !== null) {
      const state = survival.facilityStates[storageId];
      const def = facilities[survival.builds[storageId]];
      paintAutomation(state, def);
      $("storageTitle").textContent = plans[survival.builds[storageId]].name;
      $("stackIntoChest").hidden = def.kind !== "storage";
      chest.innerHTML = Object.entries(state.stock)
        .filter(([, count]) => count > 0)
        .map(
          ([id, count]) =>
            `<button type="button" data-storage-item="${id}" ${lookupAttr(id)}>${itemIcon(id)} ${stockLabels[id]} ×${count}</button>`,
        )
        .join("");
      if (def.kind === "process") {
        const recipe = recipes[def.recipe];
        $("storageStatus").textContent =
          `${stockLabels[def.recipe]} · ${Math.floor((100 * state.progress) / def.seconds)}% · ${state.job === "ready" ? "Output blocked" : canProcess(state, def.recipe, recipe) ? "Processing" : "Waiting"}`;
      } else {
        $("storageStatus").textContent =
          `${chest.childElementCount} / ${packRules.chestTypes} item types`;
      }
    }
    craftSlots(selectedRecipe);
    paintActions();
  }

  function cycleSlot(index) {
    const buttons = pack.children;
    if (held !== null) buttons[held]?.setAttribute("aria-pressed", "false");
    const stack = getState().survival.packSlots[index];
    held = stack && held !== index ? index : null;
    if (held !== null) buttons[held].setAttribute("aria-pressed", "true");
    paintActions();
  }

  function paintActions() {
    const slot = getState().survival.packSlots[held];
    const enabled = Boolean(slot && !getCraftJob());
    toolbar.dataset.lookupItem = slot?.id ?? "";
    $("packTouchLookup").disabled = !enabled || Boolean(splitTargets);
    splitButton.disabled = !enabled || splitTargets?.size === 0;
    splitButton.textContent = splitTargets
      ? `Apply split (${splitTargets.size})`
      : "Split stack";
    cancelButton.hidden = !splitTargets;
    deposit.hidden = storageId === null;
    deposit.disabled = !enabled || Boolean(splitTargets);
  }

  function changed() {
    held = null;
    deps.repaint();
    survivalHud();
    writeSave();
  }

  function transfer(id, intoStorage, slotIndex = null) {
    const { survival, phase } = getState();
    if (phase !== "pack" || storageId === null || getCraftJob()) return;
    const state = survival.facilityStates[storageId];
    const def = facilities[survival.builds[storageId]];
    const contents = state.stock;
    const from = intoStorage ? survival.stock : contents;
    const to = intoStorage ? contents : survival.stock;
    if (intoStorage && !(contents[id] > 0)) {
      const types = Object.values(contents).filter((count) => count > 0).length;
      if (def.kind === "storage" && types >= packRules.chestTypes) return;
      if (
        def.kind === "process" &&
        !Object.hasOwn(recipes[def.recipe].cost, id)
      )
        return;
    }
    const selectedStack = intoStorage ? survival.packSlots[slotIndex] : null;
    let count = Math.min(
      selectedStack?.count ?? packRules.stackSize,
      from[id] ?? 0,
      intoStorage ? packRules.stackSize - (to[id] ?? 0) : packRules.stackSize,
    );
    if (!intoStorage) {
      const slots = slotsFor(survival);
      while (
        count > 0 &&
        syncPack(
          slots,
          { ...to, [id]: to[id] + count },
          packRules.slots,
          packRules.stackSize,
        ).length > packRules.slots
      )
        count--;
    }
    if (count <= 0) return;
    from[id] -= count;
    to[id] = (to[id] ?? 0) + count;
    if (selectedStack) {
      selectedStack.count -= count;
      if (!selectedStack.count) survival.packSlots[slotIndex] = null;
    }
    if (!intoStorage && !from[id]) delete from[id];
    changed();
  }

  function canVisit(source, index) {
    if (index === source) return false;
    const slots = getState().survival.packSlots;
    const target = slots[index];
    return (
      !target ||
      (target.id === slots[source]?.id && target.count < packRules.stackSize)
    );
  }

  function applySplit(source, cells) {
    const { phase, survival } = getState();
    if (
      phase !== "pack" ||
      getCraftJob() ||
      !splitStack(survival.packSlots, source, cells, packRules.stackSize)
    )
      return false;
    changed();
    return true;
  }

  pack.addEventListener("click", (event) => {
    const button = packCell(event.target);
    if (!button || getCraftJob()) return;
    const index = Number(button.dataset.packCell);
    if (splitTargets) {
      if (!canVisit(held, index)) return;
      if (!splitTargets.delete(index)) splitTargets.add(index);
      button.classList.toggle("pack-drag-target", splitTargets.has(index));
      paintActions();
      return;
    }
    const stack = getState().survival.packSlots[index];
    if (storageId !== null && stack && event.shiftKey)
      transfer(stack.id, true, index);
    else cycleSlot(index);
  });
  bindPackSplitInput({
    pack,
    sourceFor(index) {
      const source = held ?? index;
      return !splitTargets &&
        !getCraftJob() &&
        getState().survival.packSlots[source]
        ? source
        : null;
    },
    canVisit,
    applySplit,
  });

  splitButton.addEventListener("click", () => {
    if (splitTargets) {
      applySplit(held, splitTargets);
    } else {
      splitTargets = new Set();
      paintActions();
    }
  });
  cancelButton.addEventListener("click", () => {
    for (const index of splitTargets)
      pack.children[index].classList.remove("pack-drag-target");
    splitTargets = null;
    paintActions();
  });
  deposit.addEventListener("click", () => {
    const stack = getState().survival.packSlots[held];
    if (stack) transfer(stack.id, true, held);
  });
  chest.addEventListener("click", (event) => {
    const id = event.target.closest("[data-storage-item]")?.dataset.storageItem;
    if (id) transfer(id, false);
  });
  $("stackIntoChest").addEventListener("click", () => {
    const { survival, phase } = getState();
    if (phase !== "pack" || storageId === null || getCraftJob()) return;
    const state = survival.facilityStates[storageId];
    if (
      facilities[survival.builds[storageId]].kind === "storage" &&
      stackIntoChest(survival.stock, state.stock, packRules.stackSize)
    )
      changed();
  });
  return { reset, craftSlots, paintSlots };
}
