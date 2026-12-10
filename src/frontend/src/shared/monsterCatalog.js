import { runEnemyAi } from "@/core/ai/aiRunner";
import { enemyAiPrograms } from "@/core/ai/compileEnemyAi";
import { loadGameData } from "@/core/gameData";
import { scaleEnemyDefinition } from "@/core/spatialEncounters";
import { spatialScale, spatialTier } from "@/core/spatialGradient";
import {
  SURVIVAL_CAMP,
  SURVIVAL_TILE_SIZE,
} from "@/systems/survival/survivalBiomes";
import { applyEnemyHit } from "../entities/enemySeeds";
import { ENEMY_TEXTURE_DEFS } from "../vfx/enemyTextures.js";

export { ENEMY_TEXTURE_DEFS, applyEnemyHit };

let lastEnemies;
let sharedEnemies;
let earlyEnemies;
let midgameEnemies;

export function getSharedSurvivalEnemies(day = 1) {
  const { enemies } = loadGameData();
  if (lastEnemies !== enemies) {
    lastEnemies = enemies;
    sharedEnemies = [...enemies.values()].filter(
      (def) =>
        def.scope === "shared" &&
        def.seedType &&
        def.seedType !== "warden_phase",
    );
    earlyEnemies = sharedEnemies.filter((def) => def.maxHp <= 4);
    midgameEnemies = sharedEnemies.filter((def) => def.maxHp <= 6);
  }
  if (day <= 2) return earlyEnemies;
  if (day <= 5) return midgameEnemies;
  return sharedEnemies;
}

const profiles = new WeakMap();

export function createSurvivalSeedEnemy(enemyId, x, y, index, enemy = {}) {
  const data = loadGameData();
  const base = data.enemies.get(enemyId);
  const compiled = enemyAiPrograms(data).get(enemyId);
  if (!compiled || base?.scope !== "shared" || base.seedType === "warden_phase")
    throw new Error(`The survival pattern is not available: ${enemyId}`);
  const tier = spatialTier(
    { x: x / SURVIVAL_TILE_SIZE, y: y / SURVIVAL_TILE_SIZE },
    SURVIVAL_CAMP,
    "survival",
  );
  const def = scaleEnemyDefinition(base, tier);

  enemy.id = `night:${enemyId}:${index}`;
  enemy.enemyId = enemyId;
  enemy.seedType = def.seedType;
  enemy._def = def;
  profiles.set(enemy, { base, tier, compiled });
  enemy.baseMax = base.maxHp;
  enemy.awareness = spatialScale("awareness", tier);
  enemy.x = x;
  enemy.y = y;
  enemy.index = index;
  enemy.home = { x, y };
  enemy.hp = enemy.max = def.maxHp;
  enemy.phase = "chase";
  enemy.phaseSec = 0;
  enemy.dirX = 0;
  enemy.dirY = 1;
  enemy.hitDone = false;
  enemy.stun =
    enemy.hurtTimer =
    enemy.knockbackTimer =
    enemy.knockbackVx =
    enemy.knockbackVy =
      0;
  return enemy;
}

export function tickEnemyImpact(enemy, dt, moveBy) {
  if (!Object.is(enemy.hurtTimer, 0) || !(dt >= 0))
    enemy.hurtTimer = Math.max(0, (enemy.hurtTimer ?? 0) - dt);
  if (enemy.knockbackTimer > 0) {
    const sec = Math.min(dt, enemy.knockbackTimer);
    moveBy(enemy, enemy.knockbackVx * sec, enemy.knockbackVy * sec);
    enemy.knockbackTimer = Math.max(0, enemy.knockbackTimer - dt);
    const decay = Math.exp(-15 * sec);
    enemy.knockbackVx *= decay;
    enemy.knockbackVy *= decay;
  }
}

const contexts = new WeakMap();

export function stepSurvivalSeedEnemy(enemy, dt, player, hooks) {
  if (enemy.hp <= 0) return;
  const data = loadGameData();
  const profile = profiles.get(enemy);
  const base = data.enemies.get(enemy.enemyId);
  if (
    base?.scope === "shared" &&
    base.seedType &&
    base.seedType !== "warden_phase" &&
    profile.base !== base
  ) {
    enemy._def = scaleEnemyDefinition(base, profile.tier);
    profile.base = base;
    profile.compiled = enemyAiPrograms(data).get(base.id);
    enemy.seedType = base.seedType;
  }
  const config = enemy._def;
  tickEnemyImpact(enemy, dt, hooks.moveBy);

  if (enemy.phase !== "chase") enemy.phaseSec -= dt;
  if (enemy.phase === "recovery" && enemy.phaseSec <= 0) enemy.phase = "chase";
  let context = contexts.get(hooks);
  if (!context) {
    context = { ...hooks, config, distance: 0 };
    contexts.set(hooks, context);
  }
  context.config = config;
  context.distance = Math.hypot(player.x - enemy.x, player.y - enemy.y);
  runEnemyAi(profile.compiled, enemy, dt, player, context);
}
