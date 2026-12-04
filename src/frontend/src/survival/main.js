// @ts-check

import {
  loadQuarryVeins,
  loadRockSheet,
} from "../game/textures/survivalRockArt";
import { loadStructureSheet } from "../game/textures/survivalStructureArt";
import { loadTreeSheet } from "../game/textures/survivalTreeArt";
import { installShowcaseShortcut } from "../render/lighting/ShowcaseShortcut";
import { installOmenSurvey } from "./omenRuntime.js";
import { wireSurvivalActivities } from "./survivalEntryActivities.js";
import { wireSurvivalCombat } from "./survivalEntryCombat.js";
import { prepareSurvivalEntryData } from "./survivalEntryData.js";
import { wireSurvivalEcology } from "./survivalEntryEcology.js";
import { createSurvivalEntryElements } from "./survivalEntryElements.js";
import { wireSurvivalEnvironment } from "./survivalEntryEnvironment.js";
import { createSurvivalEntryFarmTick } from "./survivalEntryFarmTick.js";
import { wireSurvivalFarming } from "./survivalEntryFarming.js";
import { createSurvivalEntryFeedback } from "./survivalEntryFeedback.js";
import { createSurvivalEntryFrame } from "./survivalEntryFrame.js";
import { wireSurvivalHud } from "./survivalEntryHud.js";
import { entryImports } from "./survivalEntryImports.js";
import { launchSurvivalEntry } from "./survivalEntryLaunch.js";
import { createSurvivalEntryModeChange } from "./survivalEntryModeChange.js";
import { createSurvivalEntryModes } from "./survivalEntryModes.js";
import { createSurvivalEntryMovement } from "./survivalEntryMovement.js";
import { createSurvivalEntryPlayer } from "./survivalEntryPlayer.js";
import { wireSurvivalProjects } from "./survivalEntryProjects.js";
import { wireSurvivalRenderer } from "./survivalEntryRenderer.js";
import { wireSurvivalSaveGear } from "./survivalEntrySaveGear.js";
import { initializeSurvivalEntrySession } from "./survivalEntrySession.js";
import { initializeSurvivalEntryState } from "./survivalEntryState.js";
import { createSurvivalEntryTick } from "./survivalEntryTick.js";
import { wireSurvivalWorld } from "./survivalEntryWorld.js";
import { wireSurvivalTransparency } from "./survivalTransparency.js";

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
const [tuning, oreSheet, treeSheet, rockSheet, structureSheet] =
  await Promise.all([
    // Activities replace the placeholder after tuning has loaded.
    loadWorldTuning(() => assembly.clearRaidPaths()),
    loadQuarryVeins(),
    loadTreeSheet(),
    loadRockSheet(),
    loadStructureSheet(),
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
run.update = (dt) => {
  if (run.survival) survey.sync();
  updateWorld(dt);
};
run.draw = () => {
  drawWorld();
  survey.draw();
};
launchSurvivalEntry(run);

installShowcaseShortcut(() => run.reducedMotion);
