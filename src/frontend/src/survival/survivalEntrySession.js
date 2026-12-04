import { createFishingSplash } from "../game/textures/fishingSplash.ts";
import { bindMiningHaptics } from "./miningHaptics.js";
import { entryImports } from "./survivalEntryImports.js";

const {
  SurvivalWind,
  JuiceBus,
  createCampfireToastManager,
  SurvivalEntityViews,
  winterDay,
  createSurvivalAudio,
  clamp,
  dayStages,
} = entryImports;

export function initializeSurvivalEntrySession(run) {
  ({
    unlockAudio: run.unlockAudio,
    sound: run.sound,
    playFeedback: run.playFeedback,
    setMuted: run.setMuted,
    getContext: run.getContext,
    getMix: run.getMix,
  } = createSurvivalAudio({
    clamp,
    isMuted: () => run.muted,
  }));

  run.dailyClock = winterDay(1, run.rates.daySec, run.rates.nightSec, 0);

  run.dayTime = 0;

  run.lighting = dayStages[0];

  run.hitStop = 0;

  run.trauma = 0;

  run.impulseX = 0;

  run.impulseY = 0;

  run.attackBuffer = 0;

  run.interactionBuffered = false;

  run.footTravel = 0;

  run.impactRings = [];

  run.fireClock = 0;
  run.miningPulse = bindMiningHaptics(run.$("miningHaptics"));

  run.autoAttackKey = "emberwood-auto-attack";

  run.autoAttackEnabled = true;

  try {
    run.autoAttackEnabled = localStorage.getItem(run.autoAttackKey) !== "off";
  } catch {}

  const systemMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  run.shakeEnabled = !systemMotion.matches;
  const motionKey = "emberwood-survival-reduced-motion";
  let motionChoice;
  try {
    const motion = localStorage.getItem(motionKey);
    if (motion === "on" || motion === "off") motionChoice = motion === "on";
  } catch {
    // Use the system preference when storage is unavailable.
  }
  const motionButton = run.$("motion");
  const syncMotion = () => {
    const reduced = motionChoice ?? systemMotion.matches;
    run.reducedMotion = reduced;
    motionButton.textContent = `Reduced motion ${reduced ? "on" : "off"}`;
    motionButton.setAttribute("aria-pressed", String(reduced));
  };
  systemMotion.addEventListener("change", () => {
    if (motionChoice === undefined) syncMotion();
  });
  syncMotion();

  run.setReducedMotion = (next) => {
    motionChoice = next;
    syncMotion();
    try {
      localStorage.setItem(motionKey, next ? "on" : "off");
    } catch {
      // The preference still works during this session.
    }
  };

  const pineWind =
    import.meta.env.DEV &&
    new URLSearchParams(window.location.search).get("pineWind") === "1";
  run.survivalWind = new SurvivalWind(
    pineWind
      ? `${import.meta.env.BASE_URL}src/assets/survival/pine-wind.ogg`
      : undefined,
  );
  run.fishingSplash = createFishingSplash(
    !import.meta.env.DEV ||
      new URLSearchParams(window.location.search).get("biteSplash") !== "0",
  );

  run.survivalJuice = new JuiceBus(
    undefined,
    ({ type, x, y, payload }) => {
      if (
        payload.kind === "fishing_bite" &&
        run.fishingSplash.trigger(x, y, run.tick)
      )
        return;
      const ember = type === "camp.ember";
      run.sparks(
        x,
        y - 3,
        payload.color ?? "#bfdfab",
        payload.count ?? 3,
        ember ? "ember" : payload.material === "water" ? "water" : "wood",
      );
    },
    run.playFeedback,
  );

  run.survivalViews = new SurvivalEntityViews(
    run.survivalJuice,
    () => run.reducedMotion,
  );

  run.campfireToast = createCampfireToastManager(run.$("campfireStory"));

  run.obstacleVersion = 0;

  run.elementGrid = undefined;

  run.elementMarks = undefined;

  run.biomeGrid = null;

  run.survivalBaseTerrain = null;

  run.seededWorld = null;

  run.snowTracks = [];

  run.chunks = new Map();

  run.removedResources = new Set();

  run.survivalRoads = new Set();

  run.survival = null;

  run.saveTime = 0;

  run.emberBrazierTime = 0;

  run.menuReturnPhase = "play";

  run.discoveryTimer = undefined;
}
