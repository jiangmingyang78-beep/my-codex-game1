import { invalidateEnemyRoster, removeEnemy } from "@/core/enemyRoster";
import { drawStream } from "@/core/rngStreams";
import type { EnemyState, RunState, Systems } from "@/core/types";
import { blockedAt } from "../world/collision";
import { tileNeighborhood } from "../world/elementGrid";
import { syncRunLight } from "../world/runLight";
import { spawnDirector } from "../world/worldContext";
import { ENEMY_RADIUS } from "./combatMath";
import { enemyPool } from "./enemyPool";
import { projectilePool } from "./projectilePool";
import { shouldDespawn, spawnRadii } from "./spawnRules";

export { enemyPool } from "./enemyPool";

export function aliveEnemyCount(state: RunState, sys: Systems): number {
  let n = 0;
  for (const id in state.enemiesById) {
    const e = state.enemiesById[id];
    if (
      e.nightRound !== null ||
      sys.world.spawns.get(e.spawnId)?.regionId === state.regionId
    )
      n++;
  }
  return n;
}

type Point = { x: number; y: number };
const SPAWN_ATTEMPTS = 96;
const MIN_GROUP_SPACING = 2 * ENEMY_RADIUS;
function overlapsGroupMember(active: readonly Point[], p: Point) {
  for (const e of active) {
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    if (
      Math.abs(dx) < MIN_GROUP_SPACING &&
      Math.abs(dy) < MIN_GROUP_SPACING &&
      Math.hypot(dx, dy) < MIN_GROUP_SPACING
    )
      return true;
  }
  return false;
}

export function spawnPoint(
  state: RunState,
  sys: Systems,
  id: string,
  preferred?: { x: number; y: number },
  boss = false,
) {
  return spawnGroup(state, sys, id, 1, preferred, boss, false)?.[0] ?? null;
}

/** Finds the whole group before the caller publishes any of its members. */
export function spawnGroup(
  state: RunState,
  sys: Systems,
  id: string,
  amount: number,
  preferred?: Point,
  boss = false,
  separate = true,
): Point[] | null {
  const settings = sys.data.balance.survival;
  const active = Object.values(state.enemiesById).filter(
    (e) =>
      !sys.world.spawns.has(e.spawnId) ||
      e.nightRound !== null ||
      sys.world.spawns.get(e.spawnId)?.regionId === state.regionId,
  );
  const grid = syncRunLight(state, sys);
  if (sys.onSpawnView) {
    sys.onSpawnView(sys.spawnView);
    invalidateEnemyRoster(state);
  }
  const director = spawnDirector(
    grid,
    state.hero,
    settings,
    sys.spawnView,
    active,
    (p) =>
      !blockedAt(sys.world, state.changesByObjectId, p.x, p.y, ENEMY_RADIUS) &&
      (!separate || !overlapsGroupMember(active, p)),
  );
  if (!director.hasRoom(id, boss, amount)) return null;
  const { ring } = director;
  if (ring.min > ring.max) return null;
  const at = (anchor: Point): Point[] | null => {
    if (!director.allowsLocation(anchor, id)) return null;
    if (amount === 1) return [anchor];
    const group: Point[] = [];
    const spacing = Math.max(sys.world.tileSize, MIN_GROUP_SPACING);
    for (const [dx, dy] of tileNeighborhood) {
      const p = { x: anchor.x + dx * spacing, y: anchor.y + dy * spacing };
      if (!director.allowsLocation(p, id)) continue;
      group.push(p);
      if (group.length === amount) return group;
    }
    return null;
  };
  if (preferred) {
    const group = at(preferred);
    if (group) return group;
  }
  for (let i = 0; i < SPAWN_ATTEMPTS; i++) {
    const angle = drawStream(state, "world") * 2 * Math.PI;
    const radius =
      ring.min + (ring.max - ring.min) * drawStream(state, "world");
    const p = {
      x: state.hero.x + Math.cos(angle) * radius,
      y: state.hero.y + Math.sin(angle) * radius,
    };
    const group = at(p);
    if (group) return group;
  }
  return null;
}

export function recycleDistant(state: RunState, sys: Systems) {
  const population = Object.values(state.enemiesById);
  if (!population.length) return;
  const { despawn } = spawnRadii(
    sys.data.balance.survival,
    sys.data.tileSize,
    sys.spawnView,
  );
  for (const mob of population) {
    if (
      !shouldDespawn(mob, state.hero, despawn) ||
      sys.data.enemies.get(mob.enemyId)?.phases
    )
      continue;
    removeEnemy(state, mob.id);
    enemyPool.release(mob);
  }
}

/** Called after the run's last consumer has detached. */
export function releasePopulation(state: RunState) {
  for (const id in state.enemiesById) {
    const enemy = state.enemiesById[id];
    removeEnemy(state, id);
    enemyPool.release(enemy);
  }
  while (state.projectiles.length)
    projectilePool.release(state.projectiles.pop()!);
}

export function acquireEnemy(
  id: string,
  enemyId: string,
  spawnId: string,
  x: number,
  y: number,
  hp: number,
  nightRound: number | null,
): EnemyState {
  const enemy = enemyPool.take();
  enemy.id = id;
  enemy.enemyId = enemyId;
  enemy.spawnId = spawnId;
  enemy.homeX = enemy.x = x;
  enemy.homeY = enemy.y = y;
  enemy.hp = hp;
  enemy.persistent = nightRound === null;
  enemy.nightRound = nightRound;
  return enemy;
}
