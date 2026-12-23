import {
  SURVIVAL_PRESETS,
  readSurvivalComfort,
} from "../systems/survivalTuning.ts";
import { saveRetryHelp } from "./saveWarning.js";
import { worldReadMessage } from "./survivalCheckpoints.js";

export { bindInputMapControls } from "./inputMapControls.js";

export function bindInputWorldDialogs(deps) {
  const {
    $,
    getState,
    setPhase,
    clearDiscoveryTimer,
    writeSave,
    readSave,
    getActiveWorld,
    survivalHud,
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
    clearGameplayInput,
    getCraftJob,
  } = deps;

  const settingsDialog = $("survivalSettingsDialog");
  let settingsSaveStatus;
  $("survivalSettings").addEventListener("click", () => {
    const { phase, survival } = getState();
    if (phase !== "play" || getCraftJob()) return;
    setPhase("settings");
    clearGameplayInput();
    $("cozyMode").checked = survival.cozyMode;
    $("peacefulNight").checked = survival.peacefulNight;
    if (!settingsSaveStatus) {
      settingsSaveStatus = settingsDialog.ownerDocument.createElement("div");
      settingsSaveStatus.id = "survivalSettingsSaveStatus";
      settingsSaveStatus.setAttribute("role", "status");
      settingsDialog.append(settingsSaveStatus);
    }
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
    settingsSaveStatus.textContent = writeSave() === false ? saveRetryHelp : "";
  };
  $("cozyMode").addEventListener("change", saveComfortSettings);
  $("peacefulNight").addEventListener("change", saveComfortSettings);
  function resumeAfterSettings() {
    if (settingsDialog.open || getState().phase !== "settings") return;
    setPhase("play");
    $("survivalSettings").focus();
  }
  $("closeSurvivalSettings").addEventListener("click", () => {
    settingsDialog.close();
    // Native focus returns before the queued close event. Accept hotkeys immediately.
    resumeAfterSettings();
  });
  settingsDialog.addEventListener("close", resumeAfterSettings);

  $("iceFishingAction").addEventListener("click", () => {
    const spot = nearIceFishingSpot();
    if (spot) fishAt(spot);
  });
  $("visitorOffer").addEventListener("click", () => {
    const guest = nearNightVisitor();
    if (guest) feedNightGuest(guest);
  });

  const seedInput = $("seedInput");
  let seedPreview;
  function previewSeed() {
    if (!$("worldDialog").open) return;
    if (!seedPreview) {
      seedPreview = seedInput.ownerDocument.createElement("p");
      seedPreview.id = "survivalSeedPreview";
      (seedInput.closest("label") ?? seedInput).after(seedPreview);
      seedInput.setAttribute(
        "aria-describedby",
        [seedInput.getAttribute("aria-describedby"), seedPreview.id]
          .filter(Boolean)
          .join(" "),
      );
    }
    const text = seedInput.value.trim();
    seedPreview.textContent = text
      ? `World seed: ${seedFromText(text)}.`
      : "Enter a number or phrase, or leave blank for a random seed.";
  }
  seedInput.addEventListener("input", previewSeed);

  let presetHintAdded = false;
  $("openWorld").addEventListener("click", () => {
    openWorldPicker();
    previewSeed();
    if (presetHintAdded || !$("worldDialog").open) return;
    const presetField = $("survivalPreset");
    const presetHint = presetField.ownerDocument.createElement("p");
    presetHint.id = "survivalSeedPresetHint";
    presetHint.textContent =
      "A seed with a saved world resumes it. Presets apply only to new worlds.";
    (presetField.closest("label") ?? presetField).after(presetHint);
    const descriptions = presetField.getAttribute("aria-describedby");
    presetField.setAttribute(
      "aria-describedby",
      [descriptions, presetHint.id].filter(Boolean).join(" "),
    );
    presetHintAdded = true;
  });
  const worldDialog = $("worldDialog");
  $("closeWorld").addEventListener("click", () => {
    if (!getState().survival) location.assign("./");
    else worldDialog.close();
  });
  worldDialog.addEventListener("cancel", (event) => {
    if (!getState().survival) event.preventDefault();
  });
  worldDialog.addEventListener("close", () => {
    if (getState().phase === "worlds" && getState().survival) {
      setPhase("play");
      $("openWorld").focus();
    }
  });

  function enterWorld(
    id,
    preset = SURVIVAL_PRESETS.standard,
    loadExisting = false,
  ) {
    if (getState().phase !== "worlds" || !validWorldId(id)) return;
    const { survival } = getState();
    const current = survival && id === getActiveWorld();
    const status = current ? "valid" : readSave(id).status;
    const fresh = status === "missing" || status === "retired";
    if (status !== "valid" && (loadExisting || !fresh)) {
      $("worldFileStatus").textContent =
        loadExisting &&
        (status === "damaged" || status === "missing") &&
        survival
          ? "Could not read that saved world."
          : worldReadMessage(status);
      return;
    }
    if (survival && !writeSave(true)) {
      $("worldFileStatus").textContent =
        "World not switched. The current world could not be saved. Check browser storage permissions or free up space, then try again.";
      return;
    }
    $("worldDialog").close();
    changeMode("survival", id, preset);
  }
  $("loadWorld").addEventListener("click", () =>
    enterWorld($("savedWorlds").value, SURVIVAL_PRESETS.standard, true),
  );
  $("createWorld").addEventListener("click", () => {
    let id;
    try {
      id = seedFromText(seedInput.value.trim());
    } catch {
      $("worldFileStatus").textContent =
        "Could not find an unused seed. Check browser storage or enter a different seed.";
      return;
    }
    enterWorld(
      id,
      SURVIVAL_PRESETS[$("survivalPreset").value] ?? SURVIVAL_PRESETS.standard,
    );
  });
  seedInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      $("createWorld").click();
    }
  });

  return { enterWorld };
}
