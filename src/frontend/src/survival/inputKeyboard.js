import { createHeldKeys } from "./heldKeys.js";
import { survivalInkKey } from "./inkCombat.js";

const movementKeys = new Set([
  "w",
  "a",
  "s",
  "d",
  "arrowup",
  "arrowleft",
  "arrowdown",
  "arrowright",
]);
const activeKeys = new Set([...movementKeys, " ", "e", "escape", "shift"]);
const blueprintKeys = new Set(["w", "a", "s", "d", "e", "shift"]);
export function bindInputKeyboard(deps) {
  const {
    $,
    keys,
    getState,
    setAttackBuffer,
    setInteractionBuffered,
    continueSurvival,
    togglePause,
    openTechTree,
    closeTechTree,
    openGear,
    openPack,
    selectQuickSlot,
    eat,
    eatReceipt,
  } = deps;

  const keyboard = Symbol("keyboard");
  const held = createHeldKeys(keys);

  function press(key) {
    pressFrom(key, keyboard);
  }

  function pressFrom(key, source) {
    const { phase } = getState();
    if (key === "escape") {
      if (phase === "menu") continueSurvival();
      else togglePause();
      return;
    }
    if (phase !== "play") return;
    if (!held.press(key, source)) return;
    if (key === "e") setInteractionBuffered(true);
    if (key === " ") setAttackBuffer(0.15);
  }

  // Blueprint controls can stop propagation before the gameplay handler.
  if (eatReceipt) {
    window.addEventListener(
      "keydown",
      (event) => {
        if (!event.repeat) eatReceipt.cancel();
      },
      { capture: true },
    );
  }
  window.addEventListener("keydown", (event) => {
    const run = getState();
    const { mode, phase } = run;
    if (mode === "survival" && (event.ctrlKey || event.metaKey || event.altKey))
      return;
    if (event.target.id === "oreFilter") return;
    const key = event.key.toLowerCase();
    if (phase === "worlds" || phase === "settings") return;
    if (
      phase === "play" &&
      (key.startsWith("arrow") || key === " ") &&
      event.target.closest?.(".status-info, #message")
    ) {
      return;
    }
    const nativeSelectOwnsKey =
      (event.target.tagName === "SELECT" ||
        event.target.tagName === "OPTION") &&
      !(
        event.target.id === "blueprint" &&
        phase === "play" &&
        blueprintKeys.has(key)
      );
    if (phase === "play" && nativeSelectOwnsKey) return;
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
    if (nativeSelectOwnsKey) return;
    if (
      key === " " &&
      event.target.closest?.(
        "button:not([data-key]),#quickSlots,#mapLandmarks,#blueprintBtn",
      )
    ) {
      return;
    }
    if (mode === "survival" && phase === "play") {
      const slot = /^[1-8]$/.test(key) ? Number(key) - 1 : -1;
      if (key === "f" || slot >= 0) {
        event.preventDefault();
        if (!event.repeat) {
          if (key !== "f") selectQuickSlot(slot);
          else if (eatReceipt) eatReceipt.perform(run, eat);
          else eat();
        }
        return;
      }
    }
    if (phase === "play" && !event.repeat && survivalInkKey(run, key)) {
      event.preventDefault();
      return;
    }
    if (!activeKeys.has(key)) return;
    if (key === " " && event.target.tagName === "BUTTON" && phase !== "play") {
      return;
    }
    event.preventDefault();
    if (
      phase === "play" &&
      movementKeys.has(key) &&
      event.target.closest?.("button")
    ) {
      $("game").focus({ preventScroll: true });
    }
    if (key !== "escape" || !event.repeat) press(key);
  });

  window.addEventListener("keyup", (event) =>
    held.release(event.key.toLowerCase(), keyboard),
  );
  window.addEventListener("blur", () => {
    eatReceipt?.cancel();
    held.clear();
    if (getState().phase === "play") togglePause();
  });

  for (const button of document.querySelectorAll("[data-key]")) {
    button.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      pressFrom(button.dataset.key, event.pointerId);
    });
    const releaseKey = (event) =>
      held.release(button.dataset.key, event.pointerId);
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      button.addEventListener(type, releaseKey);
    }
  }

  return { press };
}
