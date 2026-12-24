import { subscribeAudioMute } from "../audio/audioRuntime";
import { feedHearth } from "../systems/survival/campProjects.ts";

/**
 * @typedef {{ x: number, y: number }} CampCell
 * @typedef {{ getSurvivalCamp: () => CampCell, canReachCell: (cell: CampCell) => boolean | null }} CampReach
 */

export function bindInputGameControls(deps) {
  const {
    $,
    autoAttackKey,
    getState,
    setPhase,
    setMuted,
    setAutoAttackEnabled,
    setShakeEnabled,
    setReducedMotion,
    continueSurvival,
    togglePause,
    respawnSurvival,
    modeMenu,
    openGear,
    equipItem,
    writeSave,
  } = deps;

  $("primary").addEventListener("click", () => {
    const { mode, phase, survival } = getState();
    if (phase === "paused") togglePause();
    else if (phase === "lost") respawnSurvival();
    else if (phase === "menu") {
      if (mode === "survival" && survival && !writeSave()) {
        $("overlayText").textContent =
          "Couldn't save this camp. Keep playing Survival or try again.";
        return;
      }
      window.location.assign("./index.html");
    }
  });
  $("survivalStart").addEventListener("click", continueSurvival);
  $("modeMenu").addEventListener("click", () => {
    if (getState().phase !== "menu") modeMenu();
  });
  bindPause($("pause"), deps.keys, getState, togglePause);

  function paintToggle(id, label, pressed) {
    const button = $(id);
    button.textContent = `${label} ${pressed ? "on" : "off"}`;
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

  const shakeLabel = "Screen shake";
  $("shake").setAttribute("aria-label", shakeLabel);

  function updateShakeButton() {
    const { shakeEnabled } = getState();
    paintToggle("shake", shakeLabel, shakeEnabled);
  }

  $("shake").addEventListener("click", () => {
    setShakeEnabled(!getState().shakeEnabled);
    updateShakeButton();
  });
  updateShakeButton();

  $("motion").addEventListener("click", () => {
    setReducedMotion(!getState().reducedMotion);
  });

  const soundButton = $("mute");
  function paintSoundAction() {
    soundButton.textContent = getState().muted ? "Unmute sound" : "Mute sound";
  }
  soundButton.removeAttribute("aria-pressed");
  soundButton.addEventListener("click", () => setMuted(!getState().muted));
  const unsubscribeMute = subscribeAudioMute(paintSoundAction);
  if (import.meta.hot) import.meta.hot.dispose(unsubscribeMute);
  paintSoundAction();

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

  return { updateAutoAttackButton, updateShakeButton };
}

// Secondary touches need not produce a click. Only supplement Pause when
// a touch owns a direction; keyboard, mouse and primary taps keep native clicks.
function bindPause(button, keys, getState, togglePause) {
  const held = new Map();
  for (const pad of document.querySelectorAll('[data-key^="arrow"]')) {
    pad.addEventListener("pointerdown", (event) => {
      if (
        event.pointerType === "touch" &&
        pad.hasPointerCapture(event.pointerId)
      )
        held.set(event.pointerId, pad.dataset.key);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
      pad.addEventListener(type, (event) => held.delete(event.pointerId));
  }

  let pending = null;
  let handled = null;
  const inside = (event) =>
    button.contains(document.elementFromPoint(event.clientX, event.clientY));
  button.addEventListener("pointerdown", (event) => {
    handled = null;
    if (
      event.pointerType !== "touch" ||
      event.isPrimary ||
      getState().phase !== "play" ||
      !Array.from(held.values()).some((key) => keys.has(key))
    )
      return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    pending = handled = event.pointerId;
  });
  button.addEventListener("pointermove", (event) => {
    if (pending === event.pointerId && !inside(event)) pending = null;
  });
  for (const type of ["pointercancel", "lostpointercapture"]) {
    button.addEventListener(type, (event) => {
      if (pending === event.pointerId) pending = null;
    });
  }
  window.addEventListener("blur", () => {
    pending = null;
    held.clear();
  });
  button.addEventListener("pointerup", (event) => {
    if (pending !== event.pointerId) return;
    pending = null;
    if (getState().phase === "play" && inside(event)) togglePause();
  });
  button.addEventListener("click", (event) => {
    // Consume only this gesture's compatibility click, including after a drag.
    if (
      handled !== null &&
      (event.pointerId === handled || (!event.pointerType && event.detail > 0))
    ) {
      handled = null;
      return;
    }
    togglePause();
  });
}

/** @param {CampReach} campReach */
export function bindInputCampPanels(deps, { getSurvivalCamp, canReachCell }) {
  const {
    $,
    getState,
    setPhase,
    openTechTree,
    closeTechTree,
    paintTechTree,
    researchTechnology,
    contributeCampProject,
    openPack,
    beginCraft,
    cancelCraft,
    consumeProvision,
    exchangeFishingFind,
    eat,
    writeSave,
    survivalHud,
    invalidateHeatSources,
  } = deps;

  $("eat").addEventListener("click", eat);
  $("saveFarm").addEventListener("click", () => writeSave(true));
  $("openPack").addEventListener("click", () => openPack());
  $("openTech").addEventListener("click", openTechTree);
  $("closeTech").addEventListener("click", closeTechTree);
  $("techDialog").addEventListener("close", () => {
    if (!$("techDialog").open) closeTechTree();
  });
  $("techTree").addEventListener("click", (event) => {
    const key = event.target.closest("button[data-research]")?.dataset.research;
    if (key) researchTechnology(key);
  });
  const hearthControls = $("hearthControls");
  hearthControls.addEventListener("click", (event) => {
    const { phase, survival } = getState();
    const button = event.target.closest("button[data-fuel]");
    const item = button?.dataset.fuel;
    const restoreFocus = button === hearthControls.ownerDocument.activeElement;
    if (
      phase === "tech" &&
      item &&
      canReachCell(getSurvivalCamp()) &&
      feedHearth(survival, item)
    ) {
      invalidateHeatSources();
      paintTechTree();
      survivalHud();
      writeSave();
      if (restoreFocus) {
        (
          hearthControls.querySelector(`button[data-fuel="${item}"]:enabled`) ??
          hearthControls.querySelector("button[data-fuel]:enabled") ??
          $("closeTech")
        ).focus();
      }
    }
  });
  $("supplyOrders").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-route]");
    if (button)
      deps.deliverSupplyOrder(button.dataset.route, Number(button.dataset.day));
  });
  $("campProjectList").addEventListener("click", (event) => {
    const id = event.target.closest("button[data-donate]")?.dataset.donate;
    if (id) contributeCampProject(id);
  });
  const pack = $("packDialog");
  function resumeAfterPack() {
    // A queued close can arrive after the next kiln has opened.
    if (pack.open || getState().phase !== "pack") return;
    cancelCraft();
    setPhase("play");
    $("openPack").focus();
  }
  $("closePack").addEventListener("click", () => {
    pack.close();
    resumeAfterPack();
  });
  pack.addEventListener("close", resumeAfterPack);
  $("recipeList").addEventListener("click", (event) => {
    const id = event.target.closest("[data-recipe]")?.dataset.recipe;
    if (id)
      beginCraft(
        id,
        event.shiftKey || Boolean(event.target.closest("[data-craft-batch]")),
      );
  });
  $("packStock").addEventListener("click", (event) => {
    const id = event.target.closest(
      "button[data-use],button[data-exchange]",
    )?.dataset;
    if (id?.use) consumeProvision(id.use);
    if (id?.exchange) exchangeFishingFind(id.exchange);
  });
}
