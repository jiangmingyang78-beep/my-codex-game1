import { breadcrumb } from "../game/diagnostics/report.ts";
import { campReturnWoodLoss, clamp } from "./config.js";
import { withSaveWarning } from "./saveWarning.js";

export function createHudOverlay(deps) {
  const {
    $,
    altars,
    itemValue,
    getState,
    setPhase,
    clearGameplayInput,
    cancelCraft,
    clearPointer,
    writeSave,
    sound,
    loadout,
    maxHealth,
    updateGearHud,
    renderAdventureQuests,
  } = deps;

  let paintedMax;
  let paintedHp;
  const heartFill = (hp, index) => Math.round(clamp(hp - index, 0, 1) * 100);

  function paintHearts(hp, max) {
    if (hp === paintedHp && max === paintedMax) return;
    const hearts = $("hearts");
    hearts.setAttribute("aria-label", `${itemValue("health", hp)} / ${max}`);
    if (max !== paintedMax) {
      hearts.innerHTML = Array.from(
        { length: max },
        (_, i) =>
          `<span class="heart" style="--fill:${heartFill(hp, i)}%" aria-hidden="true">♥<span>♥</span></span>`,
      ).join("");
    } else {
      for (let i = 0; i < hearts.children.length; i++) {
        const fill = heartFill(hp, i);
        if (fill !== heartFill(paintedHp, i)) {
          hearts.children[i].style.setProperty("--fill", `${fill}%`);
        }
      }
    }
    paintedMax = max;
    paintedHp = hp;
  }

  function renderHud() {
    const { player, lit } = getState();
    paintHearts(Math.max(0, player.hp), maxHealth());
    updateGearHud();
    renderAdventureQuests();
    const count = $("count");
    const caption = `${lit.size} / 3`;
    if (count.textContent !== caption) count.textContent = caption;
    const { children } = $("seals");
    for (let i = 0; i < children.length; i++) {
      children[i].classList.toggle("on", lit.has(altars[i].sealId));
    }
  }

  function setMessage(message) {
    const log = $("message");
    if (log.textContent === message) return;
    log.textContent = message;
    log.scrollTop = 0;
  }

  function show(eyebrow, title, text, button) {
    $("eyebrow").textContent = eyebrow;
    $("overlayTitle").textContent = title;
    $("survivalStart").hidden = true;
    $("overlayText").textContent = text;
    $("primary").textContent = button;
    $("overlay").hidden = false;
  }

  function resumeFromOverlay() {
    const { phase, keys } = getState();
    const restorePauseFocus =
      phase === "paused" && document.activeElement === $("primary");
    breadcrumb(`Survival view ${phase} → play`);
    setPhase("play");
    $("overlay").hidden = true;
    $("pause").disabled = false;
    $("pause").textContent = "Pause";
    if (restorePauseFocus) $("pause").focus({ preventScroll: true });
    keys.clear();
  }

  function togglePause() {
    const { phase } = getState();
    if (phase === "play") {
      const focusResume =
        document.hasFocus() && document.activeElement === $("pause");
      breadcrumb("Survival view: play → paused");
      setPhase("paused");
      clearGameplayInput();
      $("pause").textContent = "Resume";
      show(
        "PAUSE",
        "Paused",
        "Take a break. Your camp will be here when you return.",
        "Resume Survival",
      );
      if (focusResume) $("primary").focus({ preventScroll: true });
    } else if (phase === "paused") {
      resumeFromOverlay();
    }
  }

  function finish(won) {
    const { mode, keys, defeated, elapsed, survival } = getState();
    cancelCraft();
    clearPointer();
    const survivalRun = mode === "survival";
    setPhase(survivalRun || !won ? "lost" : "win");
    keys.clear();
    $("pause").disabled = true;
    if (survivalRun) {
      const wood = campReturnWoodLoss(survival.stock.wood);
      const message = `Your crops and buildings are safe. Returning costs ${wood || "no"} Wood.`;
      show("SURVIVAL", "The Campfire Fades", message, "Return to camp");
      $("primary").focus({ preventScroll: true });
      if (writeSave() === false)
        $("overlayText").textContent = withSaveWarning(message, false);
      return;
    }
    $("pause").textContent = "Pause";
    if (won) {
      loadout().quests.recovered = true;
      renderAdventureQuests();
    }
    show(
      won ? "DAWN" : "FALLEN",
      won ? "The Ember Returns" : "The Ember Goes Dark",
      won
        ? `Three altars are lit again. You're defeated ${defeated} Name enemy, time ${Math.floor(elapsed)} s.`
        : "Try to stretch the distance while guarding the strength or return to the camp to fill the living.",
      won ? "Play again" : "Start over",
    );
    sound(won ? "win" : "hurt");
  }

  return {
    renderHud,
    setMessage,
    show,
    resumeFromOverlay,
    togglePause,
    finish,
  };
}
