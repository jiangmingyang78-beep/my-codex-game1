import { makeEvent } from "@/core/events";
import type { EnemyState, GameEvent, RunState, Systems } from "@/core/types";
import { getAdventureSpecial } from "@/entities/adventureSpecialEnemies";
import type { Point } from "@/entities/enemySeeds";
import { applyEnemyHit } from "@/shared/monsterCatalog.js";
import { bossDamageMultiplier } from "./bossFsm";
import { PLAYER, provoke } from "./ecology";
import { defeatEnemy } from "./loot";

export function hitEnemy(
  state: RunState,
  sys: Systems,
  enemy: EnemyState,
  damage: number,
  events: GameEvent[],
  attackerId = PLAYER,
  origin: Point = state.hero,
) {
  const config = sys.data.enemies.get(enemy.enemyId);
  if (!config || state.enemiesById[enemy.id] !== enemy) return false;
  const special = getAdventureSpecial(enemy.enemyId, config.specialKey);
  if (special?.isUnlocked && !special.isUnlocked(enemy, state, sys))
    return false;
  let finalDamage = damage;
  if (special?.onBeforeHit) {
    const dx = enemy.x - origin.x;
    const dy = enemy.y - origin.y;
    const len = Math.hypot(dx, dy) || 1;
    const decision = special.onBeforeHit(enemy, damage, {
      state,
      sys,
      config,
      events,
      attackDirX: dx / len,
      attackDirY: dy / len,
    });
    if (decision?.blocked) return false;
    if (typeof decision?.damage === "number") finalDamage = decision.damage;
  }
  if (attackerId === PLAYER) enemy.playerInteracted = true;
  provoke(state, sys, enemy, attackerId);
  applyEnemyHit(
    enemy,
    finalDamage * bossDamageMultiplier(enemy.bossFsm),
    origin,
    {
      config,
      emitEvent: (type, x, y, payload) =>
        events.push(makeEvent(type, x, y, payload)),
      onEnemyKilled: (target) =>
        defeatEnemy(state, sys, target, events, attackerId === PLAYER),
    },
  );
  return true;
}
