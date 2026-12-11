import { chemistrySpeed } from "@/core/chemistryStatus";
import type { AttackMove } from "@/core/dataTypes";
import type { EnemyState, RunState, Systems } from "@/core/types";
import { chillSpeed } from "../buffs";
import { moveWithCollision } from "../world/collision";
import { ENEMY_RADIUS } from "./combatMath";

export function moveEnemyBy(
  state: RunState,
  sys: Systems,
  enemy: EnemyState,
  dx: number,
  dy: number,
): void {
  const speed =
    chillSpeed(enemy, state.elapsedSec) * chemistrySpeed(enemy, false);
  moveWithCollision(
    sys.world,
    state.changesByObjectId,
    enemy.x,
    enemy.y,
    dx * speed,
    dy * speed,
    ENEMY_RADIUS,
    enemy,
  );
}

/** The rule engine owns windup and recovery. Lunge and charge share movement. */
export function advanceLunge(
  state: RunState,
  sys: Systems,
  enemy: EnemyState,
  move: AttackMove,
  dt: number,
): void {
  const travelSec = move.travelSec ?? 0.2;
  const speed = ((move.distanceTiles ?? 2) * sys.data.tileSize) / travelSec;
  moveEnemyBy(
    state,
    sys,
    enemy,
    enemy.dirX * speed * dt,
    enemy.dirY * speed * dt,
  );
}
