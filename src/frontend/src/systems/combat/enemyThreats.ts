import type { EnemyAttack } from "@/core/dataTypes";
import { EVT, makeEvent } from "@/core/events";
import type {
  EnemyState,
  GameEvent,
  Projectile,
  RunState,
  Systems,
} from "@/core/types";
import type { Point } from "@/entities/enemySeeds";
import { damageHero } from "../survival";
import { blockedAt } from "../world/collision";
import { bossStrikeToken } from "./bossFsm";
import { PLAYER, actor } from "./ecology";
import { hitEnemy } from "./enemyDamage";
import { projectilePool } from "./projectilePool";

export function clearPath(
  state: RunState,
  sys: Systems,
  ax: number,
  ay: number,
  bx: number,
  by: number,
) {
  const length = Math.hypot(bx - ax, by - ay);
  const samples = Math.ceil(length / (sys.data.tileSize / 2));
  for (let i = 1; i <= samples; i++) {
    const fraction = i / samples;
    if (
      blockedAt(
        sys.world,
        state.changesByObjectId,
        ax + (bx - ax) * fraction,
        ay + (by - ay) * fraction,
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
      Math.hypot(aim.x - target.x, aim.y - target.y) <= radius &&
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
  if (state.projectiles.length >= sys.data.balance.limits.activeProjectiles)
    return;
  const dx = aim.x - enemy.x;
  const dy = aim.y - enemy.y;
  const length = Math.hypot(dx, dy) || 1;
  const speed = attack.projectileSpeedPxPerSec ?? 100;
  const shot = projectilePool.acquire();
  shot.id = `proj_${state.idCounter++}`;
  shot.x = enemy.x;
  shot.y = enemy.y;
  shot.targetId = enemy.targetId;
  shot.sourceId = enemy.id;
  shot.bossStrike = bossStrikeToken(enemy.bossFsm);
  shot.vx = (dx * speed) / length;
  shot.vy = (dy * speed) / length;
  shot.lifeSec = attack.projectileLifetimeSec ?? 2;
  shot.damage = damage;
  state.projectiles.push(shot);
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
  if (target === state.hero)
    return damageHero(state, sys, damage, events, cause, {
      x: origin.x,
      y: origin.y,
      enemyId: attackerId,
      bossStrike: projectile
        ? projectile.bossStrike
        : bossStrikeToken(state.enemiesById[attackerId]?.bossFsm),
    });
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
