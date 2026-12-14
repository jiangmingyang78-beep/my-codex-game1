import { simFeatures } from "@/core/features/featureRegistry";
import type { EnemyState, Projectile, RunState, Systems } from "@/core/types";

export class ObjectPool<T> {
  private readonly free: T[] = [];
  constructor(
    private readonly create: () => T,
    private readonly reset: (item: T) => void,
    private readonly capacity: number,
  ) {
    for (let i = 0; i < capacity; i++) this.free.push(create());
  }
  acquire() {
    return this.free.pop() ?? this.create();
  }
  release(item: T) {
    this.reset(item);
    if (this.free.length < this.capacity) this.free.push(item);
  }
}
export const projectilePool = new ObjectPool<Projectile>(
  () => ({ id: "", x: 0, y: 0, vx: 0, vy: 0, damage: 0, lifeSec: 0 }),
  (p) => {
    p.id = "";
    p.x = p.y = p.vx = p.vy = p.damage = p.lifeSec = 0;
    p.targetId = p.sourceId = undefined;
    p.bossStrike = undefined;
    p.inkPolarity = undefined;
  },
  64,
);

export function spawnEnemyProjectile(
  state: RunState,
  sys: Systems,
  enemy: EnemyState,
  vx: number,
  vy: number,
  lifeSec: number,
  damage: number,
  bossStrike?: Projectile["bossStrike"],
): void {
  if (state.projectiles.length >= sys.data.balance.limits.activeProjectiles)
    return;
  const shot = projectilePool.acquire();
  shot.id = `proj_${state.idCounter++}`;
  shot.x = enemy.x;
  shot.y = enemy.y;
  shot.vx = vx;
  shot.vy = vy;
  shot.lifeSec = lifeSec;
  shot.sourceId = enemy.id;
  shot.targetId = enemy.targetId;
  shot.damage = damage;
  shot.bossStrike = bossStrike;
  const ink = simFeatures.enemyPolarity(state, sys, enemy);
  if (ink) shot.inkPolarity = ink;
  state.projectiles.push(shot);
}
