import { rollRun } from "../core/rng.ts";
import { combatFocus } from "../core/survivalCouplingSystem.ts";
import { lerp } from "../systems/survival/survivalNoise.ts";
import { createCombatEnemyAi } from "./combatEnemyAi.js";
import { createCombatInteract } from "./combatInteract.js";
import { createCombatStrikes } from "./combatStrikes.js";
import { createCombatThreats } from "./combatThreats.js";
import { distance } from "./config.js";
import { collectSurvivalCrystal } from "./elementChemistry.js";

export const ATTACK_PATH_STEP = 3;

export function createSurvivalCombat(deps) {
  const {
    contentId,
    getState,
    clearAt,
    startAction,
    sound,
    loadout,
    combatWeapon,
    attackToward,
    clearAttackBuffer,
  } = deps;

  const chaseStep = { x: 0, y: 0 };

  function clearCombatPath(from, to, range = distance(from, to)) {
    const steps = Math.max(1, Math.ceil(range / ATTACK_PATH_STEP));
    const { x: startX, y: startY } = from;
    const { x: endX, y: endY } = to;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!clearAt(lerp(startX, endX, t), lerp(startY, endY, t), 1)) {
        return false;
      }
    }
    return true;
  }

  const interactOps = createCombatInteract(deps);
  const threatOps = createCombatThreats({
    ...deps,
    ATTACK_PATH_STEP,
    chaseStep,
    clearCombatPath,
  });
  const {
    hurtFromEnemy,
    survivalEnemyHooks,
    updateEnemyThreats,
    clearNightThreats,
    releaseRaidProjectiles,
  } = threatOps;
  const strikeOps = createCombatStrikes({
    ...deps,
    ATTACK_PATH_STEP,
  });
  const enemyAiOps = createCombatEnemyAi({
    ...deps,
    chaseStep,
    clearCombatPath,
    survivalEnemyHooks,
    hurtFromEnemy,
    strikeEnemy: strikeOps.strikeEnemy,
  });

  function automaticAttack() {
    const { player, enemies, autoAttackEnabled, pointerPress } = getState();
    if (
      !autoAttackEnabled ||
      player.cooldown > 0 ||
      player.action ||
      pointerPress
    ) {
      return;
    }
    const range = combatWeapon().range;
    let nearest = null;
    let best = Number.POSITIVE_INFINITY;
    for (const enemy of enemies) {
      if (!strikeOps.attackable(enemy)) continue;
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const limit = Math.min(range, best);
      if (
        (Math.abs(dx) > limit && !Number.isNaN(dy)) ||
        (Math.abs(dy) > limit && !Number.isNaN(dx))
      )
        continue;
      const d = Math.hypot(dx, dy);
      if (d > range || d >= best || !clearCombatPath(player, enemy, d))
        continue;
      nearest = enemy;
      best = d;
    }
    if (nearest) attackToward(nearest);
  }

  function attack(dx, dy) {
    const { phase, player, enemies, craftJob, survival } = getState();
    const dirX = dx ?? player.dx;
    const dirY = dy ?? player.dy;
    if (phase !== "play" || player.cooldown > 0 || craftJob) return;
    const stats = loadout()?.stats;
    const weapon = combatWeapon();
    const damage =
      (stats?.damage ?? weapon.power) *
      combatFocus(survival?.survivalCondition, () => {
        survival.rngState ??= survival.seed >>> 0;
        return rollRun(survival);
      });
    player.cooldown = stats?.delay ?? weapon.delay;
    startAction(
      weapon.ranged ? "shoot" : "attack",
      Math.min(0.22, player.cooldown),
      dirX,
      dirY,
    );
    clearAttackBuffer();
    sound(weapon.ranged ? "bowRelease" : "swing");
    if (weapon.ranged) {
      loadout().arrows.push({
        contentId: contentId("projectile", "arrow"),
        x: player.x,
        y: player.y,
        dx: dirX,
        dy: dirY,
        left: weapon.range,
        damage,
      });
      return;
    }
    let strongest = null;
    for (const enemy of enemies) {
      if (!strikeOps.attackable(enemy)) continue;
      const x = enemy.x - player.x;
      const y = enemy.y - player.y;
      const d = Math.hypot(x, y);
      if (
        d > weapon.range ||
        (d > 10 && (x * dirX + y * dirY) / d < weapon.arc) ||
        !clearCombatPath(player, enemy, d)
      ) {
        continue;
      }
      const result = strikeOps.strikeEnemy(enemy, damage, dirX, dirY);
      if (!strongest || result.power > strongest.power) strongest = result;
    }
    collectSurvivalCrystal(
      getState(),
      { ...deps, clearCombatPath },
      dirX,
      dirY,
    );
    if (strongest) strikeOps.strikeFeedback(strongest, dirX, dirY);
  }

  return {
    clearCombatPath,
    automaticAttack,
    attack,
    ...interactOps,
    hurtFromEnemy,
    updateEnemyThreats,
    clearNightThreats,
    releaseRaidProjectiles,
    ...enemyAiOps,
    ...strikeOps,
  };
}
