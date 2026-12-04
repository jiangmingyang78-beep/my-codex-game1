import type {
  RenderingAndHud,
  SessionBindings,
} from "./survivalPresentationWiring";
import type {
  CombatAndFarming,
  Imports,
  Result,
  WorldQueries,
} from "./survivalWorldWiring";

type Point = { x: number; y: number };
type Actor = Point & { hp: number };
type Data = Result<"loadDataFiles">;

export interface SurvivalRunContext
  extends WorldQueries,
    CombatAndFarming,
    RenderingAndHud,
    SessionBindings {
  // DOM and session
  $(id: string): HTMLElement | null;
  canvas: HTMLCanvasElement;
  drawCoverage(): void;
  updateWorldLookup(now: number): void;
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
  survival: {
    seed: number;
    age: number;
    myth: import("../systems/myth/mythState").MythState;
    raid?: { stage: string };
  } | null;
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
