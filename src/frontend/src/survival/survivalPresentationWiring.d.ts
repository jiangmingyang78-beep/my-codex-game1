import type { createSurvivalEntryFeedback } from "./survivalEntryFeedback.js";
import type { createSurvivalEntryFrame } from "./survivalEntryFrame.js";
import type { createSurvivalEntryModeChange } from "./survivalEntryModeChange.js";
import type { createSurvivalEntryModes } from "./survivalEntryModes.js";
import type { createSurvivalEntryPlayer } from "./survivalEntryPlayer.js";
import type { createSurvivalEntryTick } from "./survivalEntryTick.js";
import type { Result } from "./survivalWorldWiring";

export type RenderingAndHud = Pick<
  Result<"createAdventureGear">,
  | "itemValue"
  | "loadout"
  | "maxHealth"
  | "combatWeapon"
  | "renderAdventureQuests"
  | "interactCommissions"
  | "discoverLandmark"
  | "interactLoot"
  | "equipItem"
  | "updateGearHud"
  | "openGear"
  | "adventureMini"
  | "addGearActors"
  | "actionTiles"
> &
  Pick<
    Result<"createSurvivalRenderer">,
    | "rect"
    | "sprite"
    | "shadow"
    | "startAction"
    | "actionAt"
    | "drawBuildBounce"
    | "inView"
    | "clearVisibleCells"
    | "draw"
    | "resetCamera"
  > &
  Pick<
    Result<"createMinimapAndHud">,
    | "renderHud"
    | "setMessage"
    | "resumeFromOverlay"
    | "togglePause"
    | "finish"
    | "heldQuickItem"
    | "heldTool"
    | "placementOptions"
    | "heldMaterial"
    | "selectQuickSlot"
    | "quickItemCount"
    | "quickSlotMarkup"
    | "closeBlueprintMenu"
    | "survivalHud"
    | "paintLandmarkControls"
    | "drawMini"
    | "saveLandmarkTarget"
    | "invalidateMiniLayer"
    | "setSelectedOre"
    | "getActiveQuickSlot"
    | "getChosenPlan"
    | "setChosenPlan"
    | "resetHudState"
    | "clearSurvivalUiCache"
  > &
  Pick<
    Result<"createSurvivalLighting">,
    "castShadow" | "postProcess" | "syncSurvivalLight" | "applyLighting"
  > &
  Pick<
    Result<"createSurvivalParticles">,
    | "spawn"
    | "sparks"
    | "pushFoliageByActors"
    | "windAt"
    | "pushParticles"
    | "ambientTick"
    | "stepParticles"
    | "drawParticles"
    | "clearParticles"
  > &
  Pick<
    Result<"createTerrainSprites">,
    | "drawShores"
    | "wheatStages"
    | "fenceTexture"
    | "structureArt"
    | "groundTexture"
    | "waterTexture"
    | "tuftSprite"
    | "flame"
    | "drawTree"
    | "stepFoliage"
    | "foliageAround"
    | "shockFoliage"
    | "getFoliage"
    | "clearFoliage"
    | "edgeInfo"
    | "edgeDither"
    | "clearEdgeCache"
    | "invalidateEdge"
  > &
  ReturnType<typeof createSurvivalEntryFeedback> &
  ReturnType<typeof createSurvivalEntryFrame>;

export type SessionBindings = Pick<
  Result<"createSurvivalAudio">,
  | "unlockAudio"
  | "sound"
  | "playFeedback"
  | "setMuted"
  | "getContext"
  | "getMix"
> &
  Pick<
    Result<"createSurvivalSave">,
    | "SAVE_VERSION"
    | "validWorldId"
    | "getActiveWorld"
    | "setActiveWorld"
    | "worldLabel"
    | "randomWorldId"
    | "seedFromText"
    | "quickItem"
    | "writeSave"
    | "readSave"
    | "registerWorld"
    | "openWorldPicker"
  > &
  Pick<
    Result<"createContentRegistry">,
    | "contentById"
    | "contentEntry"
    | "contentId"
    | "defineContent"
    | "defineContentGroup"
  > &
  Pick<
    Result<"createSurvivalCatalogConfig">,
    | "terrainContent"
    | "altars"
    | "camp"
    | "gate"
    | "core"
    | "commissionBoard"
    | "landmarks"
    | "henId"
    | "sheepId"
    | "basicStock"
    | "initialStock"
    | "stockLabels"
    | "provisions"
    | "survivalStockKey"
    | "recipes"
    | "plans"
    | "technologies"
    | "technologyBranches"
    | "wateringCanId"
    | "defaultQuickbar"
    | "plotId"
    | "wheatCropId"
  > &
  ReturnType<typeof createSurvivalEntryPlayer> &
  ReturnType<typeof createSurvivalEntryModes> &
  ReturnType<typeof createSurvivalEntryModeChange> &
  ReturnType<typeof createSurvivalEntryTick>;
