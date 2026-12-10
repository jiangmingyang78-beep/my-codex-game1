import type { EnemyDef } from "@/core/dataTypes";
import { distance2D } from "@/core/spatialHash";
import type { RunState, Systems } from "@/core/types";
import type { runContext } from "../world/runContext";
import { PLAYER } from "./ecology";

export function rangedEnemy(config: EnemyDef) {
  return (
    config.seedType === "ranged_telegraph" ||
    config.attack.type === "projectile"
  );
}

export function meleeEnemy(config: EnemyDef) {
  return (
    !rangedEnemy(config) &&
    config.seedType !== "warden_phase" &&
    config.attack.type !== "alternating"
  );
}

export function snapshotEnemyCrowd(
  state: RunState,
  sys: Systems,
  context: ReturnType<typeof runContext>,
  adventure: boolean,
  tileSize: number,
  ids: string[],
): number {
  let pack = 0;
  const { enemiesById, hero } = state;
  const definitions = sys.data.enemies;
  const reach = 8 * tileSize;
  context.clearCrowd();
  let count = 0;
  for (const id in enemiesById) {
    ids[count++] = id;
    const enemy = enemiesById[id];
    context.addActor(enemy);
    if (
      !adventure ||
      enemy.hp <= 0 ||
      enemy.targetId !== PLAYER ||
      (enemy.phase !== "chase" && enemy.phase !== "SKIRT_LIGHT") ||
      enemy.retreating
    )
      continue;
    const dx = hero.x - enemy.x;
    const dy = hero.y - enemy.y;
    if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
    const def = definitions.get(enemy.enemyId);
    if (def && meleeEnemy(def) && distance2D(dx, dy) <= reach) pack++;
  }
  ids.length = count;
  return pack;
}
