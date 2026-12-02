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

  paintToggle("motion", "Reduced motion", getState().reducedMotion);
  $("motion").addEventListener("click", () => {
    const next = !getState().reducedMotion;
    setReducedMotion(next);
    paintToggle("motion", "Reduced motion", next);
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
