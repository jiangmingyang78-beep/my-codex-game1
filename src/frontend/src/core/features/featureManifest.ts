import type { Point } from "../ai/aiTypes";
import type { TraitWorld } from "../ecs/traitWorld";
import type { InkGestureCommand } from "../inkGestureCommand";
import type { Check } from "../schemaChecks";
import type {
  ActionResult,
  Command,
  EnemyState,
  GameEvent,
  RunState,
  Systems,
} from "../types";
import type { EnemyInkPolarity } from "./inkTypes";

export type FeatureAction = { readonly id: string; readonly action: string };
export type Damage = (amount: number, cause: string) => boolean;
type Availability = (state: RunState, sys: Systems) => boolean;
type Interaction = (state: RunState, sys: Systems) => ActionResult | null;
export type Modify = (
  state: RunState,
  attribute: string,
  base: number,
  sys?: Systems,
  tx?: number,
  ty?: number,
) => number;
type RuleTick = (
  state: RunState,
  sys: Systems,
  dt: number,
  events: GameEvent[],
  damage: Damage,
) => void;
type CommandHandler = (
  state: RunState,
  sys: Systems,
  action: string,
  events: GameEvent[],
  damage: Damage,
) => void;
/** Handles one feature-owned panel/tape command type; returns the command's `ok`. */
export type PanelCommandHandler = (
  state: RunState,
  sys: Systems,
  command: Command,
  events: GameEvent[],
) => boolean;

export type DamageSource =
  | { kind: "strike"; enemy: EnemyState; origin: Point }
  | { kind: "crystal"; x: number; y: number; stage: number; melee: boolean };
export type DamageEffect = {
  damageMultiplier: number;
  knockbackMultiplier: number;
  recordChain: () => void;
};
export type AfterStep = (
  state: RunState,
  sys: Systems,
  dt: number,
  events: GameEvent[],
) => void;

export interface FeatureData {
  readonly check: Check;
  readonly publish?: (value: unknown) => void;
}

export interface ChemistryField {
  readonly stage: number;
  readonly protected: (tx: number, ty: number) => boolean;
}

export interface SimFeatureManifest {
  readonly id: string;
  readonly registerData?: () => Record<string, FeatureData>;
  readonly initState: (state: RunState, sys: Systems) => void;
  readonly actions?: readonly string[];
  readonly handleCommand?: CommandHandler;
  /** Command types (Command["type"]) this feature owns, dispatched by applyCommand. */
  readonly commands?: Readonly<Record<string, PanelCommandHandler>>;
  readonly tick: RuleTick;
  readonly serializeSlice: (state: RunState) => unknown;
  readonly deserializeSlice: (
    state: RunState,
    sys: Systems,
    raw: unknown,
  ) => void;
  readonly modify?: Modify;
  readonly damageCauses?: readonly string[];
  readonly blocksDamage?: (state: RunState, cause: string) => boolean;
  readonly canInteract?: Availability;
  readonly interact?: Interaction;
  readonly priorityInteract?: Interaction;
  readonly castGesture?: (
    state: RunState,
    sys: Systems,
    command: InkGestureCommand,
    events: GameEvent[],
  ) => boolean;
  readonly enemyPolarity?: (
    state: RunState,
    sys: Systems,
    enemy: EnemyState,
  ) => EnemyInkPolarity | undefined;
  readonly absorbHit?: (
    state: RunState,
    sys: Systems,
    polarity: EnemyInkPolarity,
    events: GameEvent[],
    phase: "beforeEvasion" | "afterEvasion",
  ) => number | undefined;
  readonly chemistryField?: (state: RunState) => ChemistryField;
  readonly releaseBursts?: (
    state: RunState,
    sys: Systems,
    events: GameEvent[],
  ) => void;
  readonly onBeforeDamage?: (
    state: RunState,
    sys: Systems,
    source: DamageSource,
    events: GameEvent[],
  ) => DamageEffect | undefined;
  readonly onAfterStep?: AfterStep;
  readonly onLootRoll?: (state: RunState) => number;
  readonly onRiposte?: (state: RunState, sys: Systems) => number;
  readonly digest?: (state: RunState) => readonly unknown[];
  readonly hasTag?: (state: RunState, tag: string, sys: Systems) => boolean;
  readonly publishTraits?: (
    state: RunState,
    sys: Systems,
    world: TraitWorld,
    entity: number,
  ) => void;
}
