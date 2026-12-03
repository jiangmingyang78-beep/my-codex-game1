import type { createSurvivalEntryElements } from "./survivalEntryElements.js";
import type { createSurvivalEntryFarmTick } from "./survivalEntryFarmTick.js";
import type { createSurvivalEntryMovement } from "./survivalEntryMovement.js";

export type Imports = typeof import("./survivalEntryImports.js").entryImports;
export type Result<K extends keyof Imports> = Imports[K] extends (
  ...args: never[]
) => infer T
  ? T
  : never;

export type WorldQueries = Pick<
  Result<"createTimeAndWeather">,
  | "DAY_SECONDS"
  | "syncDailyClock"
  | "lightAt"
  | "updateTime"
  | "paintNightForecast"
  | "drawRaidMarker"
  | "announceWinter"
  | "beginWinterDay"
> &
  Pick<
    Result<"createWorldMap">,
    | "containsTile"
    | "validCell"
    | "biomeAt"
    | "groundTile"
    | "survivalChunk"
    | "unloadDistantChunks"
    | "terrainTile"
    | "isSurvivalNearWater"
    | "getSurvivalTerrainTag"
    | "survivalHeatSources"
    | "invalidateHeatSources"
    | "resetActiveChunk"
    | "mainCampCircle"
    | "updateCampShelter"
  > &
  ReturnType<typeof createSurvivalEntryElements> &
  ReturnType<typeof createSurvivalEntryMovement>;

export type CombatAndFarming = Pick<
  Result<"createRaidsAndEncounters">,
  | "nearbyStructure"
  | "inBeaconProtection"
  | "approaches"
  | "raidRecoveryPaths"
  | "layRaidIce"
  | "refreshRaidIce"
  | "exposeRaider"
  | "cancelCampRaid"
  | "tickRaid"
  | "observeEncounters"
  | "spawnEncounterEnemies"
  | "examineSite"
  | "resetEncounterTracking"
> &
  Pick<
    Result<"createCampActivities">,
    | "iceFishingSpotAt"
    | "initIceFishing"
    | "updateCampCritters"
    | "nearIceFishingSpot"
    | "fishAt"
    | "updateIceFishing"
    | "exchangeFishingFind"
    | "nightGuests"
    | "nearNightVisitor"
    | "paintVisitorOffer"
    | "feedNightGuest"
    | "updatePeacefulVisitors"
    | "resetCampCritters"
    | "resetVisitorRetry"
    | "getCampCritters"
    | "getCritterGiftBubble"
    | "getCritterWork"
    | "getFishingState"
  > &
  Pick<
    Result<"createEcologyAndWildlife">,
    | "wildPlants"
    | "oreTypes"
    | "rockArt"
    | "plantArt"
    | "cultivatedPlantArt"
    | "cultivatedPlantStages"
    | "wildAnimalArt"
    | "wildSpeciesById"
    | "cultivatedAt"
    | "canMatureSurvivalPlant"
    | "seedNearbyPlants"
    | "ecologyBiome"
    | "habitatSummary"
    | "wildPlantAt"
    | "veinAt"
    | "rockMaterial"
    | "updateWildlife"
    | "tendWildAnimal"
    | "harvestResource"
    | "harvestable"
    | "dropGroundItems"
    | "updatePickupBar"
    | "collectGroundItems"
    | "getWildlife"
    | "setWildlife"
    | "clearWildlifeSector"
    | "resetEcologyState"
    | "getDropMotion"
    | "clearPickupNotices"
  > &
  Pick<
    Result<"createFarmingAndActions">,
    | "canReachCell"
    | "worldCell"
    | "canvasTile"
    | "hoverCell"
    | "pointedEnemy"
    | "facingCell"
    | "interactCell"
    | "clearPointer"
    | "clearGameplayInput"
    | "sameTile"
    | "say"
    | "buildingBlocks"
    | "featureAt"
    | "cellOverlaps"
    | "checkBuildPlacement"
    | "tapTerrain"
    | "tappedTerrainAction"
    | "attackToward"
    | "ripeCrop"
    | "holdPointer"
    | "actSurvival"
    | "consumeProvision"
    | "eat"
    | "progressAnimal"
    | "fenceNeighbors"
    | "cancelPointerAction"
    | "getPointerPress"
    | "setPointerPress"
    | "setMousePosition"
    | "setPointerSelection"
    | "consumePointerTool"
    | "clearPointerCell"
    | "resetNextWork"
    | "clearNaturalHits"
    | "getNaturalHits"
  > &
  Pick<
    Result<"createCampTechAndCraft">,
    | "stockCanPay"
    | "stockPay"
    | "availablePlanCost"
    | "costLabel"
    | "unlockProblem"
    | "campProjectDone"
    | "campProjectPoint"
    | "drawCampProject"
    | "contributeCampProject"
    | "deliverSupplyOrder"
    | "paintTechTree"
    | "openTechTree"
    | "closeTechTree"
    | "researchTechnology"
    | "paintPackQuickbar"
    | "editableQuickSlot"
    | "assignQuickSlot"
    | "paintPack"
    | "openPack"
    | "beginCraft"
    | "cancelCraft"
    | "advanceCraft"
    | "getCraftJob"
    | "resetCraftJob"
    | "getPackQuickSlot"
    | "setPackQuickSlot"
  > &
  Pick<
    Result<"createSurvivalCombat">,
    | "clearCombatPath"
    | "automaticAttack"
    | "attack"
    | "strikeEnemy"
    | "target"
    | "interact"
    | "updateEnemyThreats"
    | "clearNightThreats"
    | "releaseRaidProjectiles"
    | "enemyUpdate"
    | "zoneAt"
    | "attackable"
    | "shieldRaised"
    | "advanceArrows"
    | "drawArrows"
  > &
  ReturnType<typeof createSurvivalEntryFarmTick>;
