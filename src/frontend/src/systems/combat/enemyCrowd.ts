import type { EnemyDef } from "@/core/dataTypes";
import { withinRadius } from "@/core/spatialHash";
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
  context.clearCrowd();
  let count = 0;
  for (const id in state.enemiesById) {
    ids[count++] = id;
    const enemy = state.enemiesById[id];
    context.addActor(enemy);
    if (
      !adventure ||
      enemy.hp <= 0 ||
      enemy.targetId !== PLAYER ||
      (enemy.phase !== "chase" && enemy.phase !== "SKIRT_LIGHT") ||
      enemy.retreating
    )
      continue;
    const def = sys.data.enemies.get(enemy.enemyId);
    if (
      def &&
      meleeEnemy(def) &&
      withinRadius(state.hero.x - enemy.x, state.hero.y - enemy.y, 8 * tileSize)
    )
      pack++;
  }
  ids.length = count;
  return pack;
}
