import type { EnemyState, RunState, Systems } from "@/core/types";
import { chillSpeed } from "../buffs";
import { moveWithCollision } from "../world/collision";
import { ENEMY_RADIUS } from "./combatMath";

const position = { x: 0, y: 0 };

export function moveEnemyBy(
  state: RunState,
  sys: Systems,
  enemy: EnemyState,
  dx: number,
  dy: number,
): void {
  const speed = chillSpeed(enemy, state.elapsedSec);
  moveWithCollision(
    sys.world,
    state.changesByObjectId,
    enemy.x,
    enemy.y,
    dx * speed,
    dy * speed,
    ENEMY_RADIUS,
    position,
  );
  enemy.x = position.x;
  enemy.y = position.y;
}
