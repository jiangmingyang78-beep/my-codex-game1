import { META_STORAGE_KEY } from "../shared/metaUnlocks.js";
import { feedHearth } from "../systems/survival/campProjects.ts";
import {
  CAMP_LANDMARK,
  landmarkId,
  landmarkKinds,
} from "../systems/survival/landmarks.ts";
import { COAL_VEIN } from "../systems/survival/survivalBiomes.ts";
import {
  SURVIVAL_PRESETS,
  readSurvivalComfort,
} from "../systems/survivalTuning.ts";

const activeKeys = [
  "w",
  "a",
  "s",
  "d",
  "arrowup",
  "arrowleft",
  "arrowdown",
  "arrowright",
  " ",
  "e",
  "escape",
  "shift",
];

export function bindSurvivalInputs(deps) {
  const {
    $,
    canvas,
    getSurvivalCamp,
    keys,
    autoAttackKey,
    terrainContent,
    oreTypes,
    getState,
    setPhase,
    setMuted,
    setAutoAttackEnabled,
    setShakeEnabled,
    setAttackBuffer,
    setInteractionBuffered,
    clearDiscoveryTimer,
    continueSurvival,
    togglePause,
    respawnSurvival,
    modeMenu,
    openTechTree,
    closeTechTree,
    paintTechTree,
    researchTechnology,
    contributeCampProject,
    openGear,
    equipItem,
    openPack,
    beginCraft,
    cancelCraft,
    consumeProvision,
    exchangeFishingFind,
    selectQuickSlot,
    placementOptions,
    heldMaterial,
    heldTool,
    cancelPointerAction,
    setChosenPlan,
    closeBlueprintMenu,
    editableQuickSlot,
    getPackQuickSlot,
    setPackQuickSlot,
    paintPackQuickbar,
    assignQuickSlot,
    eat,
    writeSave,
    survivalHud,
    invalidateHeatSources,
    invalidateMiniLayer,
    setSelectedOre,
    drawMini,
    paintNightForecast,
    paintVisitorOffer,
    cancelCampRaid,
    nearIceFishingSpot,
    fishAt,
    nearNightVisitor,
    feedNightGuest,
    openWorldPicker,
    validWorldId,
    changeMode,
    seedFromText,
    worldCell,
    saveLandmarkTarget,
    paintLandmarkControls,
    clearGameplayInput,
    canvasTile,
    tappedTerrainAction,
    getCraftJob,
    getPointerPress,
    setPointerPress,
    setMousePosition,
    setPointerSelection,
    refreshCrossModeUnlocks,
    unlockAudio,
  } = deps;

  function press(key) {
    const { phase } = getState();
    if (key === "escape") {
      if (phase === "menu") continueSurvival();
      else togglePause();
      return;
    }
    if (phase !== "play") return;
    if (key === "e" && !keys.has(key)) setInteractionBuffered(true);
    if (key === " " && !keys.has(key)) setAttackBuffer(0.15);
    keys.add(key);
  }

  window.addEventListener("keydown", (event) => {
    const { mode, phase } = getState();
    if (event.target.id === "oreFilter") return;
    const key = event.key.toLowerCase();
    if (phase === "worlds" || phase === "settings") return;
    if (
      mode === "survival" &&
      key === "t" &&
      (phase === "play" || phase === "tech")
    ) {
      event.preventDefault();
      if (!event.repeat) {
        if (phase === "tech") closeTechTree();
        else openTechTree();
      }
      return;
    }
    if (phase === "tech") return;
    if (phase === "pack" || phase === "gear") {
      if (key === "i" && !event.repeat) {
        event.preventDefault();
        $(phase === "pack" ? "packDialog" : "equipmentDialog").close();
      }
      return;
    }
    if (phase === "play" && key === "i") {
      event.preventDefault();
      if (!event.repeat) {
        if (mode === "adventure") openGear();
        else openPack();
      }
      return;
    }
    if (
      (event.target.tagName === "SELECT" ||
        event.target.tagName === "OPTION") &&
      !(
        event.target.id === "blueprint" &&
        phase === "play" &&
        ["w", "a", "s", "d", "e", "shift"].includes(key)
      )
    ) {
      return;
    }
    if (key === " " && event.target.closest?.("#quickSlots,#mapLandmarks")) {
      return;
    }
    const slot = /^[1-8]$/.test(key) ? Number(key) - 1 : -1;
    if (mode === "survival" && phase === "play" && (key === "f" || slot >= 0)) {
      event.preventDefault();
      if (!event.repeat) {
        if (key === "f") eat();
        else selectQuickSlot(slot);
      }
      return;
    }
    if (!activeKeys.includes(key)) return;
    if (key === " " && event.target.tagName === "BUTTON" && phase !== "play") {
      return;
    }
    event.preventDefault();
    if (key !== "escape" || !event.repeat) press(key);
  });

  window.addEventListener("keyup", (event) =>
    keys.delete(event.key.toLowerCase()),
  );
  window.addEventListener("blur", () => {
    keys.clear();
    if (getState().phase === "play") togglePause();
  });

  for (const button of document.querySelectorAll("[data-key]")) {
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      press(button.dataset.key);
    });
    const releaseKey = () => keys.delete(button.dataset.key);
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      button.addEventListener(type, releaseKey);
    }
  }

  $("primary").addEventListener("click", () => {
    const { mode, phase, survival } = getState();
    if (phase === "paused") togglePause();
    else if (phase === "lost") respawnSurvival();
    else if (phase === "menu") {
      if (mode === "survival" && survival && !writeSave()) {
        $("overlayText").textContent =
          "Local archive failed to write. You can continue with the current survival.";
        return;
      }
      window.location.assign("./index.html");
    }
  });
  $("survivalStart").addEventListener("click", continueSurvival);
  $("modeMenu").addEventListener("click", () => {
    if (getState().phase !== "menu") modeMenu();
  });
  $("pause").addEventListener("click", togglePause);

  function paintToggle(id, label, pressed, inverted = false) {
    const button = $(id);
    const on = Boolean(pressed) !== inverted;
    button.textContent = `${label} ${on ? "on" : "off"}`;
    button.setAttribute("aria-pressed", String(pressed));
  }

  function updateAutoAttackButton() {
    const { autoAttackEnabled } = getState();
    paintToggle("autoAttack", "Auto-attack", autoAttackEnabled);
  }

  $("autoAttack").addEventListener("click", () => {
    const next = !getState().autoAttackEnabled;
    setAutoAttackEnabled(next);
    updateAutoAttackButton();
    try {
      localStorage.setItem(autoAttackKey, next ? "on" : "off");
    } catch {}
  });
  updateAutoAttackButton();

  function updateShakeButton() {
    const { shakeEnabled } = getState();
    paintToggle("shake", "Screen shake", shakeEnabled);
  }

  $("shake").addEventListener("click", () => {
    setShakeEnabled(!getState().shakeEnabled);
    updateShakeButton();
  });
  updateShakeButton();

  $("mute").addEventListener("click", () => {
    const nextMuted = !getState().muted;
    setMuted(nextMuted);
    paintToggle("mute", "Sound", nextMuted, true);
  });

  $("openGear").addEventListener("click", openGear);
  $("closeGear").addEventListener("click", () => $("equipmentDialog").close());
  $("equipmentDialog").addEventListener("close", () => {
    if (getState().phase === "gear") setPhase("play");
    $("openGear").focus();
  });
  $("lootList").addEventListener("click", (event) => {
    const id = event.target.closest("button[data-equip]")?.dataset.equip;
    if (!id) return;
    equipItem(id);
    $("lootList").querySelector(`button[data-equip="${id}"]`)?.focus();
  });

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

  $("eat").addEventListener("click", eat);
  $("saveFarm").addEventListener("click", () => writeSave(true));
  $("openPack").addEventListener("click", openPack);
  $("openTech").addEventListener("click", openTechTree);
  $("closeTech").addEventListener("click", closeTechTree);
  $("techDialog").addEventListener("close", () => {
    if (!$("techDialog").open) closeTechTree();
  });
  $("techTree").addEventListener("click", (event) => {
    const key = event.target.closest("button[data-research]")?.dataset.research;
    if (key && researchTechnology(key)) {
      ($("techTree").querySelector("button:enabled") ?? $("closeTech")).focus();
    }
  });
  $("hearthControls").addEventListener("click", (event) => {
    const { phase, survival } = getState();
    const item = event.target.closest("button[data-fuel]")?.dataset.fuel;
    if (
      phase === "tech" &&
      item &&
      deps.canReachCell(getSurvivalCamp()) &&
      feedHearth(survival, item)
    ) {
      invalidateHeatSources();
      paintTechTree();
      survivalHud();
      writeSave();
    }
  });
  $("campProjectList").addEventListener("click", (event) => {
    const id = event.target.closest("button[data-donate]")?.dataset.donate;
    if (id) contributeCampProject(id);
  });
  $("closePack").addEventListener("click", () => $("packDialog").close());
  $("packDialog").addEventListener("close", () => {
    if (getState().phase !== "pack") return;
    cancelCraft();
    setPhase("play");
    $("openPack").focus();
  });
  $("recipeList").addEventListener("click", (event) => {
    const id = event.target.closest("button[data-craft]")?.dataset.craft;
    if (id) beginCraft(id);
  });
  $("packStock").addEventListener("click", (event) => {
    const id = event.target.closest(
      "button[data-use],button[data-exchange]",
    )?.dataset;
    if (id?.use) consumeProvision(id.use);
    if (id?.exchange) exchangeFishingFind(id.exchange);
  });

  const oreFilter = $("oreFilter");
  for (const [id, def] of Object.entries(oreTypes)) {
    oreFilter.add(new Option(def.name, id));
  }
  oreFilter.add(new Option(terrainContent[COAL_VEIN].name, "coal"));
  oreFilter.addEventListener("change", () => {
    setSelectedOre(oreFilter.value);
    invalidateMiniLayer();
    drawMini();
  });

  const landmarkKind = $("landmarkKind");
  const landmarkTarget = $("landmarkTarget");
  for (const [kind, def] of Object.entries(landmarkKinds)) {
    landmarkKind.add(new Option(def.name, kind));
  }
  landmarkTarget.addEventListener("change", () => {
    const { phase, survival } = getState();
    if (phase !== "play") {
      landmarkTarget.value = survival.landmarkTarget;
      return;
    }
    saveLandmarkTarget(landmarkTarget.value);
  });
  $("addLandmark").addEventListener("click", () => {
    const { phase, player, survival } = getState();
    if (phase !== "play") return;
    const mark = { ...worldCell(player), kind: landmarkKind.value };
    const id = landmarkId(mark);
    const existing = survival.landmarks.find(
      (entry) => landmarkId(entry) === id,
    );
    if (existing) existing.kind = mark.kind;
    else survival.landmarks.push(mark);
    saveLandmarkTarget(id);
    paintLandmarkControls();
  });
  $("removeLandmark").addEventListener("click", () => {
    const { phase, survival } = getState();
    if (phase !== "play" || survival.landmarkTarget === CAMP_LANDMARK) return;
    survival.landmarks = survival.landmarks.filter(
      (mark) => landmarkId(mark) !== survival.landmarkTarget,
    );
    saveLandmarkTarget(CAMP_LANDMARK);
    paintLandmarkControls();
    landmarkTarget.focus();
  });

  const settingsDialog = $("survivalSettingsDialog");
  $("survivalSettings").addEventListener("click", () => {
    const { phase, survival } = getState();
    if (phase !== "play" || getCraftJob()) return;
    setPhase("settings");
    clearGameplayInput();
    $("cozyMode").checked = survival.cozyMode;
    $("peacefulNight").checked = survival.peacefulNight;
    settingsDialog.showModal();
  });

  const saveComfortSettings = () => {
    const { phase, survival } = getState();
    if (phase !== "settings") return;
    Object.assign(
      survival,
      readSurvivalComfort({
        cozyMode: $("cozyMode").checked,
        peacefulNight: $("peacefulNight").checked,
      }),
    );
    if (!survival.cozyMode) {
      survival.shivering = false;
      survival.warmRestSec = 0;
    }
    if (survival.peacefulNight && survival.raid.stage === "active") {
      cancelCampRaid();
    }
    if (survival.peacefulNight) {
      clearDiscoveryTimer();
      $("encounterToast").hidden = true;
    }
    survivalHud();
    paintNightForecast();
    paintVisitorOffer();
    writeSave();
  };
  $("cozyMode").addEventListener("change", saveComfortSettings);
  $("peacefulNight").addEventListener("change", saveComfortSettings);
  $("closeSurvivalSettings").addEventListener("click", () =>
    settingsDialog.close(),
  );
  settingsDialog.addEventListener("close", () => {
    if (getState().phase === "settings") {
      setPhase("play");
      $("survivalSettings").focus();
    }
  });

  $("iceFishingAction").addEventListener("click", () => {
    const spot = nearIceFishingSpot();
    if (spot) fishAt(spot);
  });
  $("visitorOffer").addEventListener("click", () => {
    const guest = nearNightVisitor();
    if (guest) feedNightGuest(guest);
  });

  $("openWorld").addEventListener("click", openWorldPicker);
  $("closeWorld").addEventListener("click", () => $("worldDialog").close());
  $("worldDialog").addEventListener("close", () => {
    if (getState().phase === "worlds") {
      setPhase("play");
      $("openWorld").focus();
    }
  });

  function enterWorld(id, preset = SURVIVAL_PRESETS.standard) {
    if (getState().phase !== "worlds" || !validWorldId(id)) return;
    $("worldDialog").close();
    changeMode("survival", id, preset);
  }
  $("loadWorld").addEventListener("click", () =>
    enterWorld($("savedWorlds").value),
  );
  $("createWorld").addEventListener("click", () =>
    enterWorld(
      seedFromText($("seedInput").value.trim()),
      SURVIVAL_PRESETS[$("survivalPreset").value] ?? SURVIVAL_PRESETS.standard,
    ),
  );
  $("seedInput").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      $("createWorld").click();
    }
  });

  function matchesPointer(press, event) {
    return press?.id === event.pointerId;
  }

  function trackMouse(event) {
    const { mode, phase } = getState();
    if (phase !== "play") return;
    const position = { x: event.clientX, y: event.clientY };
    if (mode === "survival" && event.pointerType !== "touch") {
      setMousePosition(position);
    }
    const pointerPress = getPointerPress();
    if (!matchesPointer(pointerPress, event)) return;
    if (
      !pointerPress.touch &&
      !(event.buttons & (pointerPress.button === 2 ? 2 : 1))
    ) {
      setPointerPress(null);
    } else pointerPress.position = position;
  }

  canvas.addEventListener("pointerenter", trackMouse);
  canvas.addEventListener("pointermove", trackMouse);
  canvas.addEventListener("pointerdown", (event) => {
    const { mode, phase, tick } = getState();
    const rightClick = mode === "survival" && event.button === 2;
    if (
      phase !== "play" ||
      getCraftJob() ||
      (!rightClick && event.button !== 0)
    ) {
      return;
    }
    const cell = canvasTile(event.clientX, event.clientY);
    if (!cell || getPointerPress()) return;
    if (event.pointerType === "touch") setMousePosition(null);
    else trackMouse(event);
    setPointerPress({
      id: event.pointerId,
      button: event.button,
      touch: event.pointerType === "touch",
      start: tick,
      tool: heldTool(),
      position: { x: event.clientX, y: event.clientY },
      held: false,
      acted: false,
    });
  });
  canvas.addEventListener("contextmenu", (event) => {
    const { mode, phase } = getState();
    if (mode === "survival" && phase === "play") event.preventDefault();
  });
  function clearMatchingPointer(event) {
    if (matchesPointer(getPointerPress(), event)) setPointerPress(null);
  }

  canvas.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "touch") setMousePosition(null);
    clearMatchingPointer(event);
  });
  window.addEventListener("pointerup", (event) => {
    const { mode, phase } = getState();
    const pressState = getPointerPress();
    if (!matchesPointer(pressState, event)) return;
    setPointerPress(null);
    if (
      event.button !== pressState.button ||
      pressState.held ||
      mode !== "survival" ||
      phase !== "play" ||
      getCraftJob()
    ) {
      return;
    }
    const cell = canvasTile(event.clientX, event.clientY);
    const action = cell && tappedTerrainAction(pressState, cell);
    if (action) {
      setPointerSelection(cell, action);
      setInteractionBuffered(true);
    }
  });
  window.addEventListener("pointercancel", clearMatchingPointer);
  window.addEventListener("pagehide", () => writeSave());
  window.addEventListener("pageshow", refreshCrossModeUnlocks);
  window.addEventListener("storage", (event) => {
    if (event.key === META_STORAGE_KEY || event.key === null) {
      refreshCrossModeUnlocks();
    }
  });
  for (const event of ["pointerdown", "keydown"]) {
    window.addEventListener(event, unlockAudio, { passive: true, once: true });
  }

  return {
    press,
    updateAutoAttackButton,
    updateShakeButton,
    enterWorld,
  };
}
