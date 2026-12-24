// @ts-check
import "./campTravel.css";
import "./packNarrow.css";
import { enterWorld } from "../adapters/enterWorld";
import { liveWorld } from "../adapters/liveWorld";

import {
  loadQuarryVeins,
  loadRockSheet,
} from "../game/textures/survivalRockArt";
import { loadStructureSheet } from "../game/textures/survivalStructureArt";
import { loadTreeSheet } from "../game/textures/survivalTreeArt";
import { installShowcaseShortcut } from "../render/lighting/ShowcaseShortcut";
import { wireSurvivalEcology } from "./survivalEntryEcology.js";
import { wireSurvivalEnvironment } from "./survivalEntryEnvironment.js";
import { createSurvivalEntryFarmTick } from "./survivalEntryFarmTick.js";
import {
  createSurvivalEntryElements,
  createSurvivalEntryFeedback,
} from "./survivalEntryFeedback.js";
import { createSurvivalEntryFrame } from "./survivalEntryFrame.js";
import { entryImports } from "./survivalEntryImports.js";
import { launchSurvivalEntry } from "./survivalEntryLaunch.js";
import { createSurvivalEntryModeChange } from "./survivalEntryModeChange.js";
import { createSurvivalEntryModes } from "./survivalEntryModes.js";
import { createSurvivalEntryMovement } from "./survivalEntryMovement.js";
import { createSurvivalEntryPlayer } from "./survivalEntryPlayer.js";
import { initializeSurvivalEntrySession } from "./survivalEntrySession.js";
import {
  initializeSurvivalEntryState,
  prepareSurvivalEntryData,
} from "./survivalEntryState.js";
import { createSurvivalEntryTick } from "./survivalEntryTick.js";
import {
  wireSurvivalActivities,
  wireSurvivalCombat,
  wireSurvivalFarming,
  wireSurvivalHud,
  wireSurvivalProjects,
  wireSurvivalRenderer,
  wireSurvivalSaveGear,
} from "./survivalEntryWiring.js";
import { wireSurvivalWorld } from "./survivalEntryWorld.js";
import { wireSurvivalTransparency } from "./survivalTransparency.js";

if (import.meta.env.DEV)
  await import("../game/dev/liveDataMirror").then(
    ({ installLegacyDataMirror }) => installLegacyDataMirror(),
  );

if (
  !new URLSearchParams(location.search).has("launch") ||
  (await enterWorld("survival"))
) {
  try {
    await bootSurvival();
  } catch (error) {
    if (liveWorld) liveWorld.fail(error);
    else throw error;
  }
}

async function bootSurvival() {
  const assembly =
    /** @type {import("./survivalEntryStages").SurvivalEntryAssembly} */ ({});
  prepareSurvivalEntryData(assembly);
  // Make the original hoisted functions available before any startup side effects.
  Object.assign(assembly, createSurvivalEntryFeedback(assembly));
  Object.assign(assembly, createSurvivalEntryElements(assembly));
  Object.assign(assembly, createSurvivalEntryMovement(assembly));
  Object.assign(assembly, createSurvivalEntryPlayer(assembly));
  Object.assign(assembly, createSurvivalEntryModes(assembly));
  Object.assign(assembly, createSurvivalEntryModeChange(assembly));
  Object.assign(assembly, createSurvivalEntryTick(assembly));
  Object.assign(assembly, createSurvivalEntryFarmTick(assembly));
  Object.assign(assembly, createSurvivalEntryFrame(assembly));
  const { loadWorldTuning } = entryImports;
  const [
    tuning,
    oreSheet,
    treeSheet,
    rockSheet,
    structureSheet,
    { installOmenSurvey },
  ] = await Promise.all([
    // Activities replace the placeholder after tuning has loaded.
    loadWorldTuning(() => assembly.clearRaidPaths()),
    loadQuarryVeins(),
    loadTreeSheet(),
    loadRockSheet(),
    loadStructureSheet(),
    import("./omenRuntime.js"),
  ]);
  assembly.tuning = tuning;
  const state = Object.assign(assembly, initializeSurvivalEntryState(assembly));
  initializeSurvivalEntrySession(state);
  wireSurvivalEnvironment(state);
  wireSurvivalWorld(state, treeSheet, structureSheet);
  wireSurvivalSaveGear(state);
  wireSurvivalProjects(state);
  wireSurvivalActivities(state);
  wireSurvivalCombat(state);
  wireSurvivalEcology(state, oreSheet, rockSheet);
  wireSurvivalHud(state);
  const run = Object.assign(state, wireSurvivalFarming(state));
  wireSurvivalTransparency(run);
  wireSurvivalRenderer(run);
  const drawWorld = run.draw;
  const survey = installOmenSurvey(run);
  const updateWorld = run.update;
  run.update = (/** @type {number} */ dt) => {
    if (run.survival) survey.sync();
    updateWorld(dt);
  };
  run.draw = () => {
    drawWorld();
    survey.draw();
  };
  launchSurvivalEntry(run);
  installShowcaseShortcut(() => run.reducedMotion);
}
