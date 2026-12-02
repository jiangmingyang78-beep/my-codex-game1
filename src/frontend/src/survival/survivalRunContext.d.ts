import type { createSurvivalEntryElements } from "./survivalEntryElements.js";
import type { createSurvivalEntryFarmTick } from "./survivalEntryFarmTick.js";
import type { createSurvivalEntryFeedback } from "./survivalEntryFeedback.js";
import type { createSurvivalEntryFrame } from "./survivalEntryFrame.js";
import type { createSurvivalEntryModeChange } from "./survivalEntryModeChange.js";
import type { createSurvivalEntryModes } from "./survivalEntryModes.js";
import type { createSurvivalEntryMovement } from "./survivalEntryMovement.js";
import type { createSurvivalEntryPlayer } from "./survivalEntryPlayer.js";
import type { createSurvivalEntryTick } from "./survivalEntryTick.js";
type Imports = typeof import("./survivalEntryImports.js").entryImports;
type Result<K extends keyof Imports> = Imports[K] extends (
  ...args: never[]
) => infer T
  ? T
  : never;
type Point = { x: number; y: number };
type Actor = Point & { hp: number };
type Data = Result<"loadDataFiles">;

type WorldQueries = Pick<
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

type CombatAndFarming = Pick<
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

type RenderingAndHud = Pick<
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

type SessionBindings = Pick<
  Result<"createSurvivalAudio">,
  "unlockAudio" | "sound" | "setMuted" | "getContext" | "getMix"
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

export interface SurvivalRunContext
  extends WorldQueries,
    CombatAndFarming,
    RenderingAndHud,
    SessionBindings {
  // DOM and session
  $(id: string): HTMLElement | null;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  mini: CanvasRenderingContext2D | null;
  muted: boolean;
  shakeEnabled: boolean;
  reducedMotion: boolean;
  setReducedMotion(next: boolean): void;
  autoAttackKey: string;
  autoAttackEnabled: boolean;
  discoveryTimer: ReturnType<typeof setTimeout> | undefined;
  keys: Set<string>;
  miningPulse: ReturnType<
    typeof import("./miningHaptics.js").bindMiningHaptics
  >;
  fishingSplash: ReturnType<
    typeof import("../game/textures/fishingSplash").createFishingSplash
  >;
  survivalViews: InstanceType<Imports["SurvivalEntityViews"]>;

  clearRaidPathsImpl: Result<"createRaidsAndEncounters">["clearRaidPaths"];

  saveHelperMakeSurvival: Result<"createSurvivalSave">["makeSurvival"];

  // State and the interval before the first run starts
  mode: "survival" | "adventure";
  phase: string | undefined;
  tuning: Awaited<Result<"loadWorldTuning">>;
  rates: Result<"survivalRates">;
  catalogDefinitions: Data["survivalCatalog"];
  survivalRecipeData: Data["recipes"];
  survivalRecipes: Data["survivalRecipes"];
  crossModeUnlocks: Result<"readCrossModeUnlocks">;
  weatherState: Result<"createWeatherState">;
  weatherMods: Result<"getWeatherModifiers">;
  plantRegistry: Result<"createPlantRegistry">;
  dailyClock: Result<"winterDay">;
  lighting: Imports["dayStages"][number];
  survival: { seed: number; age: number; raid?: { stage: string } } | null;
  player: Actor | undefined;
  enemies: Actor[];
  drops: Point[] | undefined;
  lit: Set<string> | undefined;
  clock: number | undefined;
  elapsed: number | undefined;
  defeated: number | undefined;
  flash: number | undefined;
  tick: number;
  last: number;
  frameDt: number;
  hitStop: number;
  attackBuffer: number;
  interactionBuffered: boolean;
  dayTime: number;
  emberBrazierTime: number;
  obstacleVersion: number;
  enemyProjectiles: unknown[];
  enemyAoeZones: unknown[];

  // World queries and navigation
  world: Result<"buildBaseClassicWorld">;
  baseWorld: Result<"buildBaseClassicWorld">;
  survivalCamp: Result<"createSurvivalCatalogConfig">["camp"];
  well: Point;
  chunks: Map<string, unknown>;
  removedResources: Set<string>;
  biomeGrid: unknown;
  seededWorld: Result<"createSurvivalWorld"> | null;
  elementGrid: InstanceType<Imports["ElementGrid"]> | undefined;
  survivalGrid: InstanceType<Imports["LightGrid"]>;
  navigation: InstanceType<Imports["WorldContext"]>;

  // Combat and farming
  attack(dx?: number, dy?: number): void;
  clearAt(x: number, y: number, radius?: number): boolean;
  containsTile(x: number, y: number): boolean;
  canReachCell(cell: Point | null): boolean | null;
  canvasTile(x: number, y: number): Point | null;
  worldCell(actor: Point): Point;
  sameTile(a: Point, b: Point): boolean;
  attackToward(at: Point): void;
  actSurvival(cell?: Point | null, tool?: string): void;
  tapTerrain(cell: Point | null, tool?: string): void;
  tappedTerrainAction(
    press: { button: number; touch: boolean; tool: string },
    cell: Point,
  ): string;
  consumeProvision(id: string): void;
  checkBuildPlacement(
    cell: Point,
    type: number,
    material: string,
  ): { problem: string } | { cost: Record<string, number> };
  fenceNeighbors(tx: number, ty: number, useCache?: boolean): number;
  say(text: string, cue?: string): void;
  startAction(
    kind: string,
    duration: number,
    dx: number,
    dy: number,
    tool?: string,
  ): void;
  actionAt(kind: string, at: Point, tool?: string): void;
  rect(color: string, x: number, y: number, w: number, h: number): void;
  nightMobPool: InstanceType<Imports["MobPool"]>;
  nightSerial: number;
  clearRaidPaths(): void;
  healingPickupId: string;

  // Rendering and HUD
  weatherRenderer: Result<"createWeatherRenderer">;
  rainArt: Result<"createSurvivalRainArt">;
  camera: Point;
  ambientQuality: number;
  trauma: number;
  impulseX: number;
  impulseY: number;
  impactRings: unknown[];
  snowTracks: unknown[];
  elementMarks: InstanceType<Imports["ElementMarks"]> | undefined;
  spawnView(): Point & { width: number; height: number };
  paintElementRect(
    color: number,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void;
}
