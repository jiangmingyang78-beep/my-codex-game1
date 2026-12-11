import type { Point } from "@/core/ai/aiTypes";
import { chemistryCue } from "@/core/chemistryCue";
import { consumeBrittle } from "@/core/chemistryStatus";
import { chemistryRules } from "@/core/elementAttributes";
import { makeEvent } from "@/core/events";
import type { EnemyState, GameEvent, RunState, Systems } from "@/core/types";
import { getAdventureSpecial } from "@/entities/adventureSpecialEnemies";
import { INK_RESONANCE } from "@/features/ink/sim/inkAbilityConfig";
import {
  inkBreakPolarity,
  recordInkChain,
} from "@/features/ink/sim/inkCounter";
import { INK_CUE, inkCue } from "@/features/ink/sim/inkCues";
import {
  getInkState,
  heroCombatPolarity,
} from "@/features/ink/sim/inkPolarity";
import { enemyInkPolarity } from "@/features/ink/sim/inkResonance";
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
  const polarity =
    inkStrike && finalDamage > 0
      ? inkBreakPolarity(
          heroCombatPolarity(state, sys),
          enemyInkPolarity(state, sys, enemy),
        )
      : undefined;
  if (polarity) {
    finalDamage *= INK_RESONANCE.breakDamageMultiplier;
    inkCue(events, INK_CUE.polarityBreak, enemy.x, enemy.y, {
      polarity,
      dx: enemy.x - origin.x,
      dy: enemy.y - origin.y,
    });
  }
  if (inkStrike && finalDamage > 0 && consumeBrittle(enemy)) {
    finalDamage *= chemistryRules.shatterMultiplier;
    const stage = getInkState(state).stage;
    chemistryCue(
      events,
      polarity ? "polarity_shatter" : "shatter",
      enemy.x,
      enemy.y,
      stage,
    );
    if (polarity) recordInkChain(state, polarity, events);
  }
  if (attackerId === PLAYER) enemy.playerInteracted = true;
  provoke(state, sys, enemy, attackerId);
  applyEnemyHit(
    enemy,
    finalDamage * bossDamageMultiplier(enemy.bossFsm),
    origin,
    {
      config,
      knockbackMultiplier: polarity
        ? INK_RESONANCE.breakKnockbackMultiplier
        : 1,
      emitEvent: (type, x, y, payload) =>
        events.push(makeEvent(type, x, y, payload)),
      onEnemyKilled: (target) => {
        if (polarity) recordInkChain(state, polarity, events);
        defeatEnemy(state, sys, target, events, attackerId === PLAYER);
      },
    },
  );
  return true;
}
