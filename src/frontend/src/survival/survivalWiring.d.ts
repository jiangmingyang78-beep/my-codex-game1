import type { createSurvivalEntryFarmTick } from "./survivalEntryFarmTick.js";
import type {
  createSurvivalEntryElements,
  createSurvivalEntryFeedback,
} from "./survivalEntryFeedback.js";
import type { createSurvivalEntryFrame } from "./survivalEntryFrame.js";
import type { createSurvivalEntryModeChange } from "./survivalEntryModeChange.js";
import type { createSurvivalEntryModes } from "./survivalEntryModes.js";
import type { createSurvivalEntryMovement } from "./survivalEntryMovement.js";
import type { createSurvivalEntryPlayer } from "./survivalEntryPlayer.js";
import type { createSurvivalEntryTick } from "./survivalEntryTick.js";

export type Imports = typeof import("./survivalEntryImports.js").entryImports;
export type Result<K extends keyof Imports> = Imports[K] extends (
  ...args: never[]
) => infer T
  ? T
  : never;

export type SurvivalWiredApis = Result<"createTimeAndWeather"> &
  Result<"createWorldMap"> &
  Result<"createRaidsAndEncounters"> &
  Result<"createCampActivities"> &
  Result<"createEcologyAndWildlife"> &
  Result<"createFarmingAndActions"> &
  Result<"createCampTechAndCraft"> &
  Result<"createSurvivalCombat"> &
  Result<"createAdventureGear"> &
  Result<"createSurvivalRenderer"> &
  Result<"createMinimapAndHud"> &
  Result<"createSurvivalLighting"> &
  Result<"createSurvivalParticles"> &
  Result<"createTerrainSprites"> &
  Result<"createSurvivalAudio"> &
  Omit<Result<"createSurvivalSave">, "files" | "makeSurvival"> &
  Result<"createContentRegistry"> &
  Result<"createSurvivalCatalogConfig"> &
  ReturnType<typeof createSurvivalEntryElements> &
  ReturnType<typeof createSurvivalEntryMovement> &
  ReturnType<typeof createSurvivalEntryFarmTick> &
  ReturnType<typeof createSurvivalEntryFeedback> &
  ReturnType<typeof createSurvivalEntryFrame> &
  ReturnType<typeof createSurvivalEntryPlayer> &
  ReturnType<typeof createSurvivalEntryModes> &
  ReturnType<typeof createSurvivalEntryModeChange> &
  ReturnType<typeof createSurvivalEntryTick>;
