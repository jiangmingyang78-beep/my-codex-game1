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

  $("motion").addEventListener("click", () => {
    setReducedMotion(!getState().reducedMotion);
  });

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

  return { updateAutoAttackButton, updateShakeButton };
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
      canReachCell(getSurvivalCamp()) &&
      feedHearth(survival, item)
    ) {
      invalidateHeatSources();
      paintTechTree();
      survivalHud();
      writeSave();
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
  $("closePack").addEventListener("click", () => $("packDialog").close());
  $("packDialog").addEventListener("close", () => {
    if (getState().phase !== "pack") return;
    cancelCraft();
    setPhase("play");
    $("openPack").focus();
  });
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
