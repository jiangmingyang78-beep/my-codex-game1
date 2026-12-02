// @ts-check
import { loadQuarryVeins } from "../game/textures/survivalRockArt";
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

const run =
  /** @type {import("./survivalRunContext").SurvivalRunContext} */ ({});
// Make the original hoisted functions available before any startup side effects.
Object.assign(run, createSurvivalEntryFeedback(run));
Object.assign(run, createSurvivalEntryElements(run));
Object.assign(run, createSurvivalEntryMovement(run));
Object.assign(run, createSurvivalEntryPlayer(run));
Object.assign(run, createSurvivalEntryModes(run));
Object.assign(run, createSurvivalEntryModeChange(run));
Object.assign(run, createSurvivalEntryTick(run));
Object.assign(run, createSurvivalEntryFarmTick(run));
Object.assign(run, createSurvivalEntryFrame(run));
prepareSurvivalEntryData(run);
const { loadWorldTuning } = entryImports;
const [tuning, oreSheet] = await Promise.all([
  loadWorldTuning(() => run.clearRaidPaths()),
  loadQuarryVeins(),
]);
run.tuning = tuning;
initializeSurvivalEntryState(run);
initializeSurvivalEntrySession(run);
wireSurvivalEnvironment(run);
wireSurvivalWorld(run);
wireSurvivalSaveGear(run);
wireSurvivalProjects(run);
wireSurvivalActivities(run);
wireSurvivalCombat(run);
wireSurvivalEcology(run, oreSheet);
wireSurvivalHud(run);
wireSurvivalFarming(run);
wireSurvivalRenderer(run);
launchSurvivalEntry(run);
