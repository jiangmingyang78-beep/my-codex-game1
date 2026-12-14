export function bindInputQuickSlots(deps) {
  const {
    $,
    keys,
    getState,
    selectQuickSlot,
    placementOptions,
    heldMaterial,
    cancelPointerAction,
    setChosenPlan,
    closeBlueprintMenu,
    editableQuickSlot,
    getPackQuickSlot,
    setPackQuickSlot,
    paintPackQuickbar,
    assignQuickSlot,
    survivalHud,
  } = deps;

  const findQuickSlot = (event) => event.target.closest("[data-quick-slot]");
  const quickSlotIndex = (slot) => Number(slot?.dataset.quickSlot);

  $("quickSlots").addEventListener("click", (event) => {
    const slot = findQuickSlot(event);
    if (slot) selectQuickSlot(quickSlotIndex(slot));
  });
  function applyBlueprint(key) {
    if (
      getState().phase !== "play" ||
      !placementOptions(heldMaterial()).some(([option]) => option === key)
    ) {
      return false;
    }
    cancelPointerAction();
    setChosenPlan(key);
    survivalHud();
    return true;
  }
  $("blueprint").addEventListener("change", (event) => {
    if (applyBlueprint(event.target.value)) event.target.blur();
  });
  $("blueprint").addEventListener("blur", () => keys.clear());

  const blueprintButton = $("blueprintBtn");
  const blueprintList = $("blueprintList");
  blueprintButton.setAttribute("aria-haspopup", "listbox");
  blueprintButton.setAttribute("aria-controls", blueprintList.id);
  blueprintList.setAttribute("aria-labelledby", blueprintButton.id);

  const preventMouseDownDefault = (event) => event.preventDefault();
  blueprintButton.addEventListener("mousedown", preventMouseDownDefault);
  blueprintList.addEventListener("mousedown", preventMouseDownDefault);

  function openBlueprintMenu(keyboard) {
    blueprintList.hidden = false;
    blueprintButton.setAttribute("aria-expanded", "true");
    if (keyboard)
      blueprintList.querySelector('[aria-selected="true"]')?.focus();
  }

  function chooseBlueprint(key, restoreFocus) {
    closeBlueprintMenu();
    if (!key) return;
    applyBlueprint(key);
    if (restoreFocus) blueprintButton.focus({ preventScroll: true });
  }

  blueprintButton.addEventListener("click", (event) => {
    if (blueprintList.hidden) openBlueprintMenu(event.detail === 0);
    else closeBlueprintMenu();
  });
  blueprintButton.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    event.stopPropagation();
    openBlueprintMenu(true);
  });
  blueprintList.addEventListener("click", (event) => {
    const key = event.target.closest("li[data-plan]")?.dataset.plan;
    chooseBlueprint(key, blueprintList.contains(document.activeElement));
  });
  blueprintList.addEventListener("keydown", (event) => {
    const option = event.target.closest("li[data-plan]");
    if (!option) return;
    const key = event.key;
    if (key === "Tab") {
      closeBlueprintMenu();
      blueprintButton.focus({ preventScroll: true });
      return;
    }
    const next =
      key === "ArrowDown"
        ? (option.nextElementSibling ?? blueprintList.firstElementChild)
        : key === "ArrowUp"
          ? (option.previousElementSibling ?? blueprintList.lastElementChild)
          : key === "Home"
            ? blueprintList.firstElementChild
            : key === "End"
              ? blueprintList.lastElementChild
              : null;
    if (!next && key !== "Escape" && key !== "Enter" && key !== " ") return;
    event.preventDefault();
    event.stopPropagation();
    if (next) next.focus();
    else if (key === "Escape") {
      closeBlueprintMenu();
      blueprintButton.focus({ preventScroll: true });
    } else chooseBlueprint(option.dataset.plan, true);
  });
  document.addEventListener("pointerdown", (event) => {
    if (!event.target.closest(".bp-menu")) closeBlueprintMenu();
  });
  document.addEventListener("keydown", (event) => {
    if (
      event.key !== "Escape" ||
      blueprintList.hidden ||
      getState().phase !== "play"
    ) {
      return;
    }
    // Pointer opening leaves focus outside the list, before global pause.
    event.preventDefault();
    event.stopPropagation();
    closeBlueprintMenu();
  });

  $("packQuickSlots").addEventListener("click", (event) => {
    const index = quickSlotIndex(findQuickSlot(event));
    if (!editableQuickSlot(index)) return;
    setPackQuickSlot(index);
    paintPackQuickbar();
    $("packQuickItem").focus();
  });
  $("packQuickItem").addEventListener("change", (event) =>
    assignQuickSlot(getPackQuickSlot(), event.target.value),
  );
  $("packStock").addEventListener("dragstart", (event) => {
    const id = event.target.closest("[data-quick-item]")?.dataset.quickItem;
    if (id) event.dataTransfer.setData("text/plain", id);
  });
  $("packQuickSlots").addEventListener("dragstart", (event) => {
    const { survival } = getState();
    const index = quickSlotIndex(findQuickSlot(event));
    if (editableQuickSlot(index) && survival.quickbar[index]) {
      event.dataTransfer.setData("text/plain", survival.quickbar[index]);
    }
  });
  $("packQuickSlots").addEventListener("dragover", (event) => {
    const slot = findQuickSlot(event);
    if (!editableQuickSlot(quickSlotIndex(slot))) return;
    event.preventDefault();
    if (slot.dataset.drop !== "true") slot.dataset.drop = "true";
  });
  $("packQuickSlots").addEventListener("dragleave", (event) => {
    const slot = findQuickSlot(event);
    if (slot) Reflect.deleteProperty(slot.dataset, "drop");
  });
  $("packQuickSlots").addEventListener("drop", (event) => {
    const slot = findQuickSlot(event);
    const index = quickSlotIndex(slot);
    if (!editableQuickSlot(index)) return;
    event.preventDefault();
    Reflect.deleteProperty(slot.dataset, "drop");
    const id = event.dataTransfer.getData("text/plain");
    if (id) assignQuickSlot(index, id);
  });
}
