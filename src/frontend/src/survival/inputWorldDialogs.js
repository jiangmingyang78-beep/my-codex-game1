import {
  SURVIVAL_PRESETS,
  readSurvivalComfort,
} from "../systems/survivalTuning.ts";
import { saveRetryHelp } from "./saveWarning.js";

export function bindInputWorldDialogs(deps) {
  const {
    $,
    getState,
    setPhase,
    clearDiscoveryTimer,
    writeSave,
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

  let presetHintAdded = false;
  $("openWorld").addEventListener("click", () => {
    openWorldPicker();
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
    if (writeSave(true)) changeMode("survival", id, preset);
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

  return { enterWorld };
}
