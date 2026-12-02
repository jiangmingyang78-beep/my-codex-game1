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
  $("blueprint").addEventListener("change", (event) => {
    const key = event.target.value;
    if (
      getState().phase !== "play" ||
      !placementOptions(heldMaterial()).some(([option]) => option === key)
    ) {
      return;
    }
    cancelPointerAction();
    setChosenPlan(key);
    survivalHud();
    event.target.blur();
  });
  $("blueprint").addEventListener("blur", () => keys.clear());
  const preventMouseDownDefault = (event) => event.preventDefault();
  $("blueprintBtn").addEventListener("mousedown", preventMouseDownDefault);
  $("blueprintList").addEventListener("mousedown", preventMouseDownDefault);
  $("blueprintBtn").addEventListener("click", () => {
    const list = $("blueprintList");
    const open = list.hidden;
    list.hidden = !open;
    $("blueprintBtn").setAttribute("aria-expanded", String(open));
  });
  $("blueprintList").addEventListener("click", (event) => {
    const key = event.target.closest("li[data-plan]")?.dataset.plan;
    closeBlueprintMenu();
    if (!key) return;
    $("blueprint").value = key;
    $("blueprint").dispatchEvent(new Event("change"));
  });
  document.addEventListener("pointerdown", (event) => {
    if (!event.target.closest(".bp-menu")) closeBlueprintMenu();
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
    slot.dataset.drop = "true";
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
