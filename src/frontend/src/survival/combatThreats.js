import { ObjectPool } from "../systems/combat/projectilePool.ts";
import { SIZE, distance } from "./config.js";
import { survivalEnemyInkPolarity, survivalInkAbsorb } from "./inkCombat.js";
import { createHurtFeedback } from "./survivalHitFeedback.js";

export function createCombatThreats(deps) {
  const {
    ATTACK_PATH_STEP,
    chaseStep,
    clearCombatPath,
    enemyProjectiles,
    enemyAoeZones,
    nightMobPool,
    getState,
    clearAt,
    move,
    sound,
    sparks,
  } = deps;

  const shotPool = new ObjectPool(
    () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, damage: 0 }),
    (shot) => {
      shot.x = 0;
      shot.y = 0;
      shot.vx = 0;
      shot.vy = 0;
      shot.life = 0;
      shot.damage = 0;
      shot.raid = false;
      shot.sourceId = null;
      shot.inkPolarity = undefined;
    },
    12,
  );

  const hurtFeedback = createHurtFeedback(deps);

  function hurtFromEnemy(source, damage, polarity) {
    const run = getState();
    const { phase, player } = run;
    if (player.hurt > 0 || phase !== "play") return false;
    const dx = player.x - source.x;
    const dy = player.y - source.y;
    const d = Math.hypot(dx, dy) || 1;
    const guarded = damage * (1 - (deps.loadout()?.stats?.guard ?? 0));
    const ink =
      polarity ??
      (source.id ? survivalEnemyInkPolarity(run, source) : undefined);
    const final = ink ? survivalInkAbsorb(run, ink, guarded) : guarded;
    player.hp = Math.max(0, player.hp - final);
    player.hurt = 1.05;
    hurtFeedback(player, -dx / d, -dy / d);
    move(player, (dx / d) * 14, (dy / d) * 14, 4);
    sparks(player.x, player.y, "#ff8581", 8);
    if (player.hp === 0) deps.finish(false);
    return true;
  }

  const survivalEnemyHooks = {
    tileSize: SIZE,
    moveBy(enemy, dx, dy) {
      const { navigation } = getState();
      if (
        enemy.phase === "chase" &&
        !enemy.retreating &&
        !(enemy.knockbackTimer > 0)
      ) {
        navigation.steer(enemy, dx, dy, chaseStep);
        move(enemy, chaseStep.x, chaseStep.y, 5);
      } else move(enemy, dx, dy, 5);
    },
    emitEvent(type, x) {
      const { player } = getState();
      if (type === "enemy.telegraph") sound("cue", (x - player.x) / 85);
    },
    checkPlayerHit(enemy, reach = 12) {
      const { player } = getState();
      const d = distance(enemy, player);
      return (
        d <= reach &&
        clearCombatPath(enemy, player, d) &&
        hurtFromEnemy(
          enemy,
          enemy._def.attackDamage,
          survivalEnemyInkPolarity(getState(), enemy),
        )
      );
    },
    spawnEnemyThreat(enemy, aim, attackDef) {
      const { player } = getState();
      const damage = enemy._def.attackDamage;
      if (attackDef.mode === "aoe") {
        const radius = (attackDef.radiusTiles ?? 1.2) * SIZE;
        enemyAoeZones.push({
          ...aim,
          radius,
          remaining: 0.28,
          raid: !!enemy.raid,
        });
        sparks(aim.x, aim.y, "#ff9072", 12, "magic");
        if (
          distance(aim, player) <= radius &&
          clearCombatPath(enemy, aim) &&
          clearCombatPath(aim, player)
        ) {
          hurtFromEnemy(
            aim,
            damage,
            survivalEnemyInkPolarity(getState(), enemy),
          );
        }
        return;
      }
      if (enemyProjectiles.length >= 12) return;
      const dx = aim.x - enemy.x;
      const dy = aim.y - enemy.y;
      const d = Math.hypot(dx, dy) || 1;
      const speed = attackDef.projectileSpeedPxPerSec ?? 100;
      const shot = shotPool.acquire();
      shot.x = enemy.x;
      shot.y = enemy.y;
      shot.vx = (dx / d) * speed;
      shot.vy = (dy / d) * speed;
      shot.life = 2;
      shot.damage = damage;
      shot.raid = !!enemy.raid;
      shot.sourceId = enemy._def.id;
      const polarity = survivalEnemyInkPolarity(getState(), enemy);
      if (polarity) shot.inkPolarity = polarity;
      enemyProjectiles.push(shot);
    },
  };

  function updateEnemyThreats(dt) {
    const { phase, player } = getState();
    for (let i = enemyAoeZones.length - 1; i >= 0; i--) {
      const zone = enemyAoeZones[i];
      zone.remaining -= dt;
      if (zone.remaining <= 0) enemyAoeZones.splice(i, 1);
    }
    for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
      const shot = enemyProjectiles[i];
      const sec = Math.min(dt, shot.life);
      shot.life -= sec;
      const steps = Math.max(
        1,
        Math.ceil((Math.hypot(shot.vx, shot.vy) * sec) / ATTACK_PATH_STEP),
      );
      const dx = (shot.vx * sec) / steps;
      const dy = (shot.vy * sec) / steps;
      for (let j = 0; j < steps; j++) {
        shot.x += dx;
        shot.y += dy;
        if (!clearAt(shot.x, shot.y, 1)) {
          sparks(shot.x, shot.y, "#d4b3e5", 4, "magic");
        } else if (distance(shot, player) <= 7) {
          hurtFromEnemy(shot, shot.damage, shot.inkPolarity);
        } else {
          continue;
        }
        shot.life = 0;
        break;
      }
      if (shot.life <= 0) {
        const tail = enemyProjectiles.pop();
        if (tail !== shot) enemyProjectiles[i] = tail;
        shotPool.release(shot);
      }
      if (phase !== "play") return;
    }
  }

  function clearNightThreats(keepEncounters = false) {
    const { enemies } = getState();
    let kept = 0;
    for (const enemy of enemies) {
      if (keepEncounters && enemy.encounterEnemyKey && enemy.hp > 0) {
        enemies[kept++] = enemy;
      } else if (enemy._def) {
        nightMobPool.release(enemy);
      }
    }
    enemies.length = kept;
    while (enemyProjectiles.length) shotPool.release(enemyProjectiles.pop());
    enemyAoeZones.length = 0;
  }

  function releaseRaidProjectiles() {
    for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
      if (enemyProjectiles[i].raid) {
        shotPool.release(enemyProjectiles.splice(i, 1)[0]);
      }
    }
  }

  return {
    hurtFromEnemy,
    survivalEnemyHooks,
    updateEnemyThreats,
    clearNightThreats,
    releaseRaidProjectiles,
  };
}
