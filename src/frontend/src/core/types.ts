import type { ThermalActor } from "../systems/buffs";
import type { World } from "../systems/world/worldTypes";
import type { GameData } from "./dataTypes";
import type { FeatureAction } from "./features/featureRegistry";
import type { GameplayCueTag } from "./gas/gameplayCues";

export type RunStatus = "playing" | "won" | "dead" | "storm_lost";
export type DayPhase = "day" | "night";
export type Inventory = Record<string, number>;

export interface HeroState extends ThermalActor {
  x: number;
  y: number;
  facingX: number;
  facingY: number;
  hp: number;
  hunger: number;
  light: number;
  attackCooldownSec: number;
  attackAnimSec: number;
  invulnerableSec: number;
  hungerDamageSec: number;
  darknessDamageSec: number;
  inFire: boolean;
}

/** Per-object persistent changes (gathered, opened, lit, defeated). */
export interface ObjectChange {
  gathered?: boolean;
  renewals?: number;
  opened?: boolean;
  lit?: boolean;
  defeated?: boolean;
}

export type EnemyPhase =
  | "idle"
  | "SKIRT_LIGHT"
  | "chase"
  | "windup"
  | "attack"
  | "recovery";

export interface EnemyState extends ThermalActor {
  steering?: import("../systems/combat/tacticalMovement").SteeringMemory;
  targetId?: string;
  threatId?: string;
  threatUntil?: number;
  nextSense?: number;
  retreating?: boolean;
  persistent?: boolean;
  taskLocked?: boolean;
  playerInteracted?: boolean;
  boss?: boolean;
  category?: import("../systems/combat/spawnRules").Category;
  id: string;
  enemyId: string;
  spawnId: string;
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  hp: number;
  phase: EnemyPhase;
  phaseSec: number;
  cooldownSec: number;
  dirX: number;
  dirY: number;
  moveIndex: number;
  hitDone: boolean;
  nightRound: number | null;
  aimX?: number;
  aimY?: number;
  wardenPhase?: number;
  bossFsm?: import("../systems/combat/bossFsm").BossFsm;
  hurtTimer?: number;
  knockbackTimer?: number;
  knockbackVx?: number;
  knockbackVy?: number;
  blindUntil?: number;
}

export interface Projectile {
  inkPolarity?: import("../features/ink/sim/inkAbilityConfig").EnemyInkPolarity;
  targetId?: string;
  sourceId?: string;
  bossStrike?: import("../systems/combat/bossFsm").BossStrike;
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  lifeSec: number;
  damage: number;
}

export interface GroundLoot {
  id: string;
  itemId: string;
  count: number;
  x: number;
  y: number;
  pickupId: string | null;
  refusedNotified: boolean;
}

export interface BuffState {
  effect: "night_light_drain_multiplier" | "attack_speed_multiplier";
  multiplier: number;
  remainingSec: number;
}

interface NightRaid {
  regionId: string;
  round: number;
  spawnedIds: string[];
}

export interface RunState {
  elements: import("../systems/world/elementGrid").ElementGrid;
  weather: import("../systems/survival/weatherSystem").WeatherState;
  trailSnow: number;
  survivalCondition?: import("./survivalCouplingSystem").SurvivalCondition;
  schemaVersion: number;
  runId: string;
  seed: number;
  rngState: number;
  rngStreams: import("./rngStreams").RngStreams;
  arenaSeed?: number;
  elapsedSec: number;
  status: RunStatus;
  phase: DayPhase;
  day: number;
  regionId: string;
  heroId: string;
  hero: HeroState;
  unlockedRecipeIds: Set<string>;
  unreadRecipeIds: Set<string>;
  inventory: Inventory;
  campLevel: number;
  seals: string[];
  /** Fixed pickup IDs already claimed. Pending fixed drops are in groundLoot. */
  collectedPickups: string[];
  changesByObjectId: Record<string, ObjectChange>;
  enemiesById: Record<string, EnemyState>;
  projectiles: Projectile[];
  groundLoot: Record<string, GroundLoot>;
  buffs: Record<string, BuffState>;
  nightRaid: NightRaid | null;
  legacyDirector?: true;
  tension?: import("../systems/combat/tensionDirector").TensionState;
  emberBoons?: import("../systems/combat/emberBoons").EmberBoonState;
  autosaveSec: number;
  idCounter: number;
}

/** {type, x, y, payload}; x and y are world pixels or null when position does not apply. */
export interface GameEvent {
  type: string;
  x: number | null;
  y: number | null;
  payload: Record<string, unknown>;
  cues?: readonly GameplayCueTag[];
}

export interface StepInputState {
  moveX: number;
  moveY: number;
  attackPressed: boolean;
  interactPressed: boolean;
  itemId: string | null;
  pausePressed: boolean;
  /** Shift edge: starts the short dash (tracked outside RunState). */
  dashPressed?: boolean;
  torchStancePressed?: import("../systems/world/torchStance").TorchStanceKey;
  inkAction?: import("../features/ink/sim/inkAbilityConfig").InkActionKey;
  featureAction?: FeatureAction;
}

/** Read-only snapshot supplied by the scene when Arcade physics owns hero movement. */
interface StepFrame {
  hero?: { x: number; y: number };
  contacts?: readonly string[];
}

export type Command =
  | import("./inkGestureCommand").InkGestureCommand
  | ItemCommand;

interface ItemCommand {
  type:
    | "craft"
    | "debug"
    | "debugSpawn"
    | "craftBatch"
    | "use"
    | "interact"
    | "equip"
    | "boon"
    | "read"
    | "loadout"
    | "allGear"
    | "startCombat";
  id: string;
}

export interface StepRequest {
  sec: number;
  input?: Partial<StepInputState>;
  frame?: StepFrame;
  commands?: readonly Command[];
}

/** Everything the rule systems read: static configuration plus the generated world. */
export interface Systems {
  onSpawnView?: (view: Systems["spawnView"]) => void;
  spawnView?: import("../systems/combat/spawnRules").View;
  data: GameData;
  world: World;
}

export interface RunConfig {
  difficultyContractIds?: readonly string[];
  heroId?: string;
  systems?: Systems;
  seed?: number;
  runId?: string;
}

/** Outcome of a rule action. `reason` is a stable machine code; see reasonMessage(). */
export interface ActionResult {
  ok: boolean;
  reason?: string;
  events: GameEvent[];
  detail?: Record<string, unknown>;
}
