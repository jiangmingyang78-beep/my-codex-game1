import type { Point, SeedActor } from "@/core/ai/aiTypes";
import type { EnemyDef } from "@/core/dataTypes";

type Emit = (
  type: string,
  x: number,
  y: number,
  payload: Record<string, unknown>,
) => void;
interface HitContext<T> {
  config: EnemyDef;
  knockbackMultiplier?: number;
  emitEvent: Emit;
  onEnemyKilled(enemy: T): void;
}
/** Rules-only behavior seeds. EnemyState provides the persisted phase and aim. */
export function applyEnemyHit<T extends SeedActor>(
  enemy: T,
  damage: number,
  source: Point,
  context: HitContext<T>,
) {
  if (enemy.hp <= 0) return;
  enemy.hp -= damage;
  enemy.hurtTimer = 0.12;
  const dx = enemy.x - source.x;
  const dy = enemy.y - source.y;
  const length = Math.hypot(dx, dy) || 1;
  const speed =
    (context.config.knockbackSpeed ?? 120) * (context.knockbackMultiplier ?? 1);
  enemy.knockbackVx = (dx / length) * speed;
  enemy.knockbackVy = (dy / length) * speed;
  enemy.knockbackTimer = 0.14;
  context.emitEvent("combat.hit", enemy.x, enemy.y, {
    kind:
      enemy.hp <= 0
        ? context.config.phases || context.config.id === "beacon_keeper"
          ? "boss"
          : "finisher"
        : "strike",
    enemyId: enemy.enemyId,
    targetId: enemy.id,
    damage,
    dx: dx / length,
    dy: dy / length,
  });
  if (enemy.hp <= 0) context.onEnemyKilled(enemy);
}
