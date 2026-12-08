import type { EnemyAttack, EnemyDef, EnemyPhaseStage } from "../dataTypes";
import type { EnemyState } from "../types";

export interface Point {
  x: number;
  y: number;
}
export type SeedActor = Pick<
  EnemyState,
  | "id"
  | "enemyId"
  | "x"
  | "y"
  | "hp"
  | "dirX"
  | "dirY"
  | "phase"
  | "phaseSec"
  | "hitDone"
  | "aimX"
  | "aimY"
  | "wardenPhase"
  | "hurtTimer"
  | "knockbackTimer"
  | "knockbackVx"
  | "knockbackVy"
>;
export interface SeedContext<T extends SeedActor = SeedActor> {
  config: EnemyDef;
  distance: number;
  tileSize: number;
  windupMultiplier?: number;
  hasTag?(tag: string): boolean;
  positionRanged?(enemy: T, speed: number): boolean;
  emitEvent(
    type: string,
    x: number,
    y: number,
    payload: Record<string, unknown>,
  ): void;
  moveBy(enemy: T, dx: number, dy: number): void;
  checkPlayerHit(
    enemy: T,
    reach?: number,
    damage?: number,
    coneDeg?: number,
  ): boolean;
  spawnEnemyThreat(
    enemy: T,
    aim: Point,
    attack: EnemyAttack,
    damage?: number,
  ): void;
}
export type SeedName = EnemyPhaseStage["seedType"];
type Evaluation = (
  enemy: SeedActor,
  dt: number,
  target: Point,
  ctx: SeedContext,
  attack: EnemyAttack,
  damage: number | undefined,
  speed: number,
  seed: SeedName,
) => boolean;
export type ConditionNode = Evaluation;
export type ActionNode =
  | Evaluation
  | ((...args: Parameters<Evaluation>) => void);

export interface CompiledRule {
  readonly conditions: readonly ConditionNode[];
  readonly actions: readonly ActionNode[];
  readonly proceed: boolean;
}
export interface CompiledPlan {
  readonly chase: readonly CompiledRule[];
  readonly windup: readonly CompiledRule[];
  readonly attack: readonly CompiledRule[];
}
export interface CompiledEnemyAi {
  readonly plan?: CompiledPlan;
  readonly phases?: readonly { plan: CompiledPlan; attack: EnemyAttack }[];
}
