import { breadcrumb } from "../game/diagnostics/report.ts";
import { campReturnWoodLoss } from "./campReturnWoodLoss.js";
import { clamp } from "./config.js";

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

  function renderHud() {
    const { player, lit } = getState();
    const hearts = $("hearts");
    const max = maxHealth();
    const hp = Math.max(0, player.hp);
    hearts.setAttribute("aria-label", `${itemValue("health", hp)} / ${max}`);
    hearts.innerHTML = Array.from(
      { length: max },
      (_, i) =>
        `<span class="heart" style="--fill:${Math.round(clamp(hp - i, 0, 1) * 100)}%" aria-hidden="true">♥<span>♥</span></span>`,
    ).join("");
    updateGearHud();
    renderAdventureQuests();
    $("count").textContent = `${lit.size} / 3`;
    const children = Array.from($("seals").children);
    for (let i = 0; i < children.length; i++) {
      children[i].classList.toggle("on", lit.has(altars[i].sealId));
    }
  }

  function setMessage(message) {
    if ($("message").textContent !== message)
      $("message").textContent = message;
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
    breadcrumb(`Survival view ${phase} → play`);
    setPhase("play");
    $("overlay").hidden = true;
    $("pause").disabled = false;
    $("pause").textContent = "Pause";
    keys.clear();
  }

  function togglePause() {
    const { phase } = getState();
    if (phase === "play") {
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
      show(
        "SURVIVAL",
        "The Campfire Fades",
        `Your crops and buildings are safe. Returning costs ${wood || "no"} Wood.`,
        "Return to camp",
      );
      $("primary").focus({ preventScroll: true });
      writeSave();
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
