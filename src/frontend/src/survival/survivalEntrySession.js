import { entryImports } from "./survivalEntryImports.js";

const {
  playContextSfx,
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

  run.autoAttackKey = "emberwood-auto-attack";

  run.autoAttackEnabled = true;

  try {
    run.autoAttackEnabled = localStorage.getItem(run.autoAttackKey) !== "off";
  } catch {}

  const systemReducedMotion =
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  run.shakeEnabled = !systemReducedMotion;
  run.reducedMotion = systemReducedMotion;
  const motionKey = "emberwood-survival-reduced-motion";
  try {
    const motion = localStorage.getItem(motionKey);
    if (motion === "on" || motion === "off")
      run.reducedMotion = motion === "on";
  } catch {
    // Use the system preference when storage is unavailable.
  }

  run.setReducedMotion = (next) => {
    run.reducedMotion = next;
    try {
      localStorage.setItem(motionKey, next ? "on" : "off");
    } catch {
      // The preference still works during this session.
    }
  };

  run.survivalWind = new SurvivalWind();

  run.survivalJuice = new JuiceBus(
    undefined,
    ({ type, x, y, payload }) => {
      const ember = type === "camp.ember";
      run.sparks(
        x,
        y - 3,
        payload.color ?? "#bfdfab",
        payload.count ?? 3,
        ember ? "ember" : payload.material === "water" ? "water" : "wood",
      );
    },
    (cue, pitch) => {
      const ctxAudio = run.getContext();
      if (!run.muted && ctxAudio?.state === "running") {
        playContextSfx(ctxAudio, run.getMix(), cue, pitch);
      }
    },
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
