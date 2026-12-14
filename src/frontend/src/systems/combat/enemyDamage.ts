import type { Point } from "@/core/ai/aiTypes";
import { chemistryCue } from "@/core/chemistryCue";
import { consumeBrittle } from "@/core/chemistryStatus";
import { chemistryRules } from "@/core/elementAttributes";
import { makeEvent } from "@/core/events";
import { simFeatures } from "@/core/features/featureRegistry";
import type { EnemyState, GameEvent, RunState, Systems } from "@/core/types";
import { getAdventureSpecial } from "@/entities/adventureSpecialEnemies";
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
  inkStrike = false,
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
  const effect =
    inkStrike && finalDamage > 0
      ? simFeatures.onBeforeDamage(
          state,
          sys,
          { kind: "strike", enemy, origin },
          events,
        )
      : undefined;
  if (effect) finalDamage *= effect.damageMultiplier;
  if (inkStrike && finalDamage > 0 && consumeBrittle(enemy)) {
    finalDamage *= chemistryRules.shatterMultiplier;
    const stage = simFeatures.modify(state, "chemistryStage", 0);
    chemistryCue(
      events,
      effect ? "polarity_shatter" : "shatter",
      enemy.x,
      enemy.y,
      stage,
    );
    effect?.recordChain();
  }
  if (attackerId === PLAYER) enemy.playerInteracted = true;
  provoke(state, sys, enemy, attackerId);
  applyEnemyHit(
    enemy,
    finalDamage * bossDamageMultiplier(enemy.bossFsm),
    origin,
    {
      config,
      knockbackMultiplier: effect?.knockbackMultiplier ?? 1,
      emitEvent: (type, x, y, payload) =>
        events.push(makeEvent(type, x, y, payload)),
      onEnemyKilled: (target) => {
        effect?.recordChain();
        defeatEnemy(state, sys, target, events, attackerId === PLAYER);
      },
    },
  );
  return true;
}
