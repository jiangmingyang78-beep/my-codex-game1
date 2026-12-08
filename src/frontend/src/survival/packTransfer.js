import { facilities, packRules } from "../systems/survival/facilities.ts";
import { syncPack } from "../systems/survival/packStorage.ts";
import { itemIcon } from "./itemSprites.js";
import { paintPackMarkup } from "./paintPackMarkup.js";

export const packCell = (element) => element?.closest?.("[data-pack-cell]");

export function paintStorageContents(chest, stock, stockLabels) {
  paintPackMarkup(
    chest,
    Object.entries(stock)
      .filter(([, count]) => count > 0)
      .map(
        ([id, count]) =>
          `<button type="button" data-storage-item="${id}" data-lookup-item="${id}">${itemIcon(id)} ${stockLabels[id]} ×${count}</button>`,
      )
      .join(""),
  );
}

export function bindStorageWithdrawal(chest, withdraw, close) {
  chest.addEventListener("click", (event) => {
    const row = event.target.closest("[data-storage-item]");
    if (!row) return;
    const { storageItem } = row.dataset;
    if (row !== chest.ownerDocument.activeElement) {
      withdraw(storageItem);
      return;
    }

    const index = Array.from(chest.children).indexOf(row);
    withdraw(storageItem);
    if (row.isConnected) return;

    // A partial withdrawal replaces the same row; a whole stack removes it.
    const sameItem = Array.from(chest.children).find(
      (item) => item.dataset.storageItem === storageItem,
    );
    (
      sameItem ??
      chest.children[index] ??
      chest.lastElementChild ??
      close
    ).focus({ preventScroll: true });
  });
}

export function bindPackSplitInput({ pack, sourceFor, canVisit, applySplit }) {
  let drag = null;
  function visit(button) {
    if (!button) return;
    const index = Number(button.dataset.packCell);
    if (!canVisit(drag.source, index)) return;
    drag.cells.add(index);
    button.classList.add("pack-drag-target");
  }
  pack.addEventListener("contextmenu", (event) => event.preventDefault());
  pack.addEventListener("pointerdown", (event) => {
    const button = packCell(event.target);
    if (event.button !== 2 || !button) return;
    const source = sourceFor(Number(button.dataset.packCell));
    if (source === null) return;
    event.preventDefault();
    drag = { pointer: event.pointerId, source, cells: new Set() };
    visit(button);
  });
  window.addEventListener("pointermove", (event) => {
    if (drag?.pointer === event.pointerId && event.buttons & 2)
      visit(packCell(event.target));
  });
  function finish(pointer, commit) {
    if (drag?.pointer !== pointer) return;
    const { source, cells } = drag;
    drag = null;
    if (commit && applySplit(source, cells)) return;
    for (const i of cells)
      pack.children[i]?.classList.remove("pack-drag-target");
  }
  window.addEventListener("pointerup", (event) =>
    finish(event.pointerId, event.button === 2),
  );
  window.addEventListener("pointercancel", (event) =>
    finish(event.pointerId, false),
  );
  window.addEventListener("blur", () => {
    if (drag) finish(drag.pointer, false);
  });
}

export function createPackTransfer(deps) {
  const {
    getState,
    getStorageId,
    getCraftJob,
    recipes,
    slotsFor,
    changed,
    warn,
  } = deps;
  return function transfer(id, intoStorage, slotIndex = null) {
    const { survival, phase } = getState();
    const storageId = getStorageId();
    if (phase !== "pack" || storageId === null || getCraftJob()) return;
    const state = survival.facilityStates[storageId];
    const def = facilities[survival.builds[storageId]];
    const contents = state.stock;
    const from = intoStorage ? survival.stock : contents;
    const to = intoStorage ? contents : survival.stock;
    if (!(from[id] > 0)) return;
    if (intoStorage && !(contents[id] > 0)) {
      if (
        def.kind === "storage" &&
        Object.values(contents).filter((count) => count > 0).length >=
          packRules.chestTypes
      ) {
        warn(
          `Chest holds only ${packRules.chestTypes} item types. Remove a different item first.`,
        );
        return;
      }
    }
    if (intoStorage && def.kind === "process") {
      const recipe = recipes[def.recipe];
      if (!acceptsIngredient(recipe, id)) {
        const ingredients = new Set([
          ...Object.keys(recipe.cost),
          ...(recipe.alternatives ?? []).flatMap((cost) => Object.keys(cost)),
        ]);
        warn(
          `Wrong ingredient. Accepted: ${Array.from(ingredients, (id) => deps.stockLabels[id]).join(", ")}.`,
        );
        return;
      }
    }

    const selectedStack = intoStorage ? survival.packSlots[slotIndex] : null;
    const storageSpace = packRules.stackSize - (to[id] ?? 0);
    if (intoStorage && storageSpace <= 0) {
      warn(
        `${deps.stockLabels[id]} is at the storage limit (${packRules.stackSize}). Take some out first.`,
      );
      return;
    }
    let count = Math.min(
      selectedStack?.count ?? packRules.stackSize,
      from[id],
      intoStorage ? storageSpace : packRules.stackSize,
    );
    if (count <= 0) return;
    if (!intoStorage) {
      const slots = slotsFor(survival);
      const fits = (amount) =>
        syncPack(
          slots,
          { ...to, [id]: to[id] + amount },
          packRules.slots,
          packRules.stackSize,
        ).length <= packRules.slots;
      if (!fits(count)) {
        // Adding more of the same item cannot make an overflowing layout fit.
        let low = 0;
        let high = count - 1;
        while (low < high) {
          const mid = Math.ceil((low + high) / 2);
          if (fits(mid)) low = mid;
          else high = mid - 1;
        }
        count = low;
      }
      if (count <= 0) {
        warn("Pack is full. Free a slot or make room in an existing stack.");
        return;
      }
    }
    from[id] -= count;
    to[id] = (to[id] ?? 0) + count;
    if (selectedStack) {
      selectedStack.count -= count;
      if (!selectedStack.count) survival.packSlots[slotIndex] = null;
    }
    if (!intoStorage && !from[id]) Reflect.deleteProperty(from, id);
    changed();
  };
}

function acceptsIngredient(recipe, id) {
  return (
    Object.hasOwn(recipe.cost, id) ||
    recipe.alternatives?.some((cost) => Object.hasOwn(cost, id))
  );
}
