import type { Point } from "@/core/ai/aiTypes";
import type { EnemyAttack } from "@/core/dataTypes";
import { EVT, makeEvent } from "@/core/events";
import { simFeatures } from "@/core/features/featureRegistry";
import { distance2D } from "@/core/spatialHash";
import type {
  EnemyState,
  GameEvent,
  Projectile,
  RunState,
  Systems,
} from "@/core/types";
import { damageHero } from "../survival";
import { blockedAt } from "../world/collision";
import { bossStrikeToken } from "./bossFsm";
import { PLAYER, actor } from "./ecology";
import { hitEnemy } from "./enemyDamage";
import { spawnEnemyProjectile } from "./projectilePool";

export function clearPath(
  state: RunState,
  sys: Systems,
  ax: number,
  ay: number,
  bx: number,
  by: number,
) {
  const dx = bx - ax;
  const dy = by - ay;
  const { world } = sys;
  const { changesByObjectId } = state;
  const length = distance2D(dx, dy);
  const samples = Math.ceil(length / (sys.data.tileSize / 2));
  for (let i = 1; i <= samples; i++) {
    const fraction = i / samples;
    if (
      blockedAt(
        world,
        changesByObjectId,
        ax + dx * fraction,
        ay + dy * fraction,
        0.1,
      )
    )
      return false;
  }
  return true;
}

export function spawnThreat(
  state: RunState,
  sys: Systems,
  events: GameEvent[],
  enemy: EnemyState,
  aim: Point,
  attack: EnemyAttack,
  damage: number,
) {
  const target = actor(state, enemy.targetId ?? PLAYER);
  if (!target) return;
  if (attack.mode === "aoe") {
    const radius = (attack.radiusTiles ?? 1.2) * sys.data.tileSize;
    events.push(
      makeEvent(EVT.enemyAoeDetonated, aim.x, aim.y, {
        enemyId: enemy.enemyId,
        radius,
      }),
    );
    if (
      distance2D(aim.x - target.x, aim.y - target.y) <= radius &&
      clearPath(state, sys, enemy.x, enemy.y, aim.x, aim.y) &&
      clearPath(state, sys, aim.x, aim.y, target.x, target.y)
    )
      strike(
        state,
        sys,
        target,
        damage,
        events,
        enemy.id,
        enemy,
        enemy.enemyId,
      );
    return;
  }
  const dx = aim.x - enemy.x;
  const dy = aim.y - enemy.y;
  const length = distance2D(dx, dy) || 1;
  const speed = attack.projectileSpeedPxPerSec ?? 100;
  spawnEnemyProjectile(
    state,
    sys,
    enemy,
    (dx * speed) / length,
    (dy * speed) / length,
    attack.projectileLifetimeSec ?? 2,
    damage,
    bossStrikeToken(enemy.bossFsm),
  );
}

export function strike(
  state: RunState,
  sys: Systems,
  target: Point,
  damage: number,
  events: GameEvent[],
  attackerId: string,
  origin: Point,
  cause: string,
  projectile?: Projectile,
) {
  if (target === state.hero) {
    const enemy = state.enemiesById[attackerId];
    const inkPolarity =
      projectile?.inkPolarity ??
      (enemy && simFeatures.enemyPolarity(state, sys, enemy));
    return damageHero(state, sys, damage, events, cause, {
      x: origin.x,
      y: origin.y,
      enemyId: attackerId,
      inkPolarity,
      bossStrike: projectile
        ? projectile.bossStrike
        : bossStrikeToken(state.enemiesById[attackerId]?.bossFsm),
    });
  }
  return hitEnemy(
    state,
    sys,
    target as EnemyState,
    damage,
    events,
    attackerId,
    origin,
  );
}
