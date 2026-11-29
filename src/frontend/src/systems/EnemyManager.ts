import type { EnemyAttack, EnemyDef } from "@/core/dataTypes";
import { EVT, makeEvent } from "@/core/events";
import type {
  EnemyState,
  GameEvent,
  Projectile,
  RunState,
  Systems,
} from "@/core/types";
import {
  type AdventureSpecialBehavior,
  getAdventureSpecial,
} from "@/entities/adventureSpecialEnemies";
import type { Point } from "@/entities/enemySeeds";
import { enemySeeds } from "@/entities/enemySeeds";
import { applyEnemyHit, tickEnemyImpact } from "@/shared/monsterCatalog.js";
import { chillSpeed } from "./buffs";
import {
  resetBossTarget,
  tickBossStagger,
  updateBossCombat,
} from "./combat/bossCombat";
import { bossDamageMultiplier, bossStrikeToken } from "./combat/bossFsm";
import { isBossCombatEnemy } from "./combat/bossMoves";
import { ENEMY_RADIUS, inCone } from "./combat/combatMath";
import { difficultyModifiers } from "./combat/difficultyContracts";
import {
  PLAYER,
  actor,
  factionOf,
  provoke,
  selectTarget,
} from "./combat/ecology";
import { updateLegacyEnemy, updateProjectiles } from "./combat/enemyAi";
import { defeatEnemy } from "./combat/loot";
import { projectilePool } from "./combat/projectilePool";
import { skirtLight } from "./combat/skirtLight";
import { torchBand } from "./combat/stealthFlank";
import {
  positionAtTorchEdge,
  tacticalPursuit,
} from "./combat/tacticalMovement";
import { TENSION_SCOUT_SPAWN } from "./combat/tensionDirector";
import { isEternalRun } from "./eternal/eternalRuntime";
import { HERO_RADIUS, chaseDisplacement } from "./movement";
import { runContext } from "./world/runContext";
import { heldTorchRadius, syncRunLight } from "./world/runLight";

import { damageHero } from "./survival";
import { blockedAt, moveWithCollision } from "./world/collision";
export {
  validateEnemyDrops,
  validateEnemySeeds,
} from "./combat/enemyValidation";
export {
  spawnResidents,
  spawnNightRaid,
  despawnNightRaid,
} from "./combat/enemySpawn";

const scratch = { x: 0, y: 0 };
function moveBy(
  state: RunState,
  sys: Systems,
  enemy: EnemyState,
  dx: number,
  dy: number,
) {
  moveWithCollision(
    sys.world,
    state.changesByObjectId,
    enemy.x,
    enemy.y,
    dx * chillSpeed(enemy, state.elapsedSec),
    dy * chillSpeed(enemy, state.elapsedSec),
    ENEMY_RADIUS,
    scratch,
  );
  enemy.x = scratch.x;
  enemy.y = scratch.y;
}

function clearPath(
  state: RunState,
  sys: Systems,
  ax: number,
  ay: number,
  bx: number,
  by: number,
) {
  const length = Math.hypot(bx - ax, by - ay);
  const samples = Math.ceil(length / (sys.data.tileSize / 2));
  for (let i = 1; i <= samples; i++) {
    const fraction = i / samples;
    if (
      blockedAt(
        sys.world,
        state.changesByObjectId,
        ax + (bx - ax) * fraction,
        ay + (by - ay) * fraction,
        0.1,
      )
    )
      return false;
  }
  return true;
}

function spawnThreat(
  state: RunState,
  sys: Systems,
  events: GameEvent[],
  enemy: EnemyState,
  aim: Point,
  attack: EnemyAttack,
  damage: number,
) {
  const target = actor(state, enemy.targetId ?? PLAYER);
  if (!target) return;
  if (attack.mode === "aoe") {
    const radius = (attack.radiusTiles ?? 1.2) * sys.data.tileSize;
    events.push(
      makeEvent(EVT.enemyAoeDetonated, aim.x, aim.y, {
        enemyId: enemy.enemyId,
        radius,
      }),
    );
    if (
      Math.hypot(aim.x - target.x, aim.y - target.y) <= radius &&
      clearPath(state, sys, enemy.x, enemy.y, aim.x, aim.y) &&
      clearPath(state, sys, aim.x, aim.y, target.x, target.y)
    )
      strike(
        state,
        sys,
        target,
        damage,
        events,
        enemy.id,
        enemy,
        enemy.enemyId,
      );
    return;
  }
  if (state.projectiles.length >= sys.data.balance.limits.activeProjectiles)
    return;
  const dx = aim.x - enemy.x;
  const dy = aim.y - enemy.y;
  const length = Math.hypot(dx, dy) || 1;
  const speed = attack.projectileSpeedPxPerSec ?? 100;
  const shot = projectilePool.acquire();
  shot.id = `proj_${state.idCounter++}`;
  shot.x = enemy.x;
  shot.y = enemy.y;
  shot.targetId = enemy.targetId;
  shot.sourceId = enemy.id;
  shot.bossStrike = bossStrikeToken(enemy.bossFsm);
  shot.vx = (dx * speed) / length;
  shot.vy = (dy * speed) / length;
  shot.lifeSec = attack.projectileLifetimeSec ?? 2;
  shot.damage = damage;
  state.projectiles.push(shot);
}

function strike(
  state: RunState,
  sys: Systems,
  target: Point,
  damage: number,
  events: GameEvent[],
  attackerId: string,
  origin: Point,
  cause: string,
  projectile?: Projectile,
) {
  if (target === state.hero)
    return damageHero(state, sys, damage, events, cause, {
      x: origin.x,
      y: origin.y,
      enemyId: attackerId,
      bossStrike: projectile
        ? projectile.bossStrike
        : bossStrikeToken(state.enemiesById[attackerId]?.bossFsm),
    });
  return hitEnemy(
    state,
    sys,
    target as EnemyState,
    damage,
    events,
    attackerId,
    origin,
  );
}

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

function rangedEnemy(config: EnemyDef) {
  return (
    config.seedType === "ranged_telegraph" ||
    config.attack.type === "projectile"
  );
}

function meleeEnemy(config: EnemyDef) {
  return (
    !rangedEnemy(config) &&
    config.seedType !== "warden_phase" &&
    config.attack.type !== "alternating"
  );
}

export function updateEnemies(
  state: RunState,
  sys: Systems,
  dt: number,
  events: GameEvent[],
) {
  const tileSize = sys.data.tileSize;

  const move = (enemy: EnemyState, dx: number, dy: number) =>
    moveBy(state, sys, enemy, dx, dy);
  const context = runContext(state, sys);
  const light = syncRunLight(state, sys);
  const adventure = !isEternalRun(state);
  const peak = adventure && state.tension?.phase === "peak";
  const radius = adventure ? heldTorchRadius(state, sys) : 0;
  const band = radius > 0 ? torchBand(radius) : undefined;
  let pack = 0;
  context.clearCrowd();
  for (const id in state.enemiesById) {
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
      Math.hypot(state.hero.x - enemy.x, state.hero.y - enemy.y) <= 8 * tileSize
    )
      pack++;
  }
  const pursue = (enemy: EnemyState, dx: number, dy: number) => {
    const step = chaseDisplacement(state, sys, enemy, dx, dy);
    move(enemy, step.x, step.y);
  };
  let currentTarget: Point = state.hero;
  let currentEnemy: EnemyState;
  let shadowFlank = false;
  const approach = (enemy: EnemyState, dx: number, dy: number) => {
    const step = tacticalPursuit(
      enemy,
      { x: dx, y: dy },
      dt,
      state,
      sys,
      context,
      shadowFlank,
      pack,
      peak,
    );
    move(enemy, step.x, step.y);
  };
  const clearShot = () =>
    clearPath(
      state,
      sys,
      currentEnemy.x,
      currentEnemy.y,
      currentTarget.x,
      currentTarget.y,
    );
  const edge = band
    ? (enemy: EnemyState, speed: number) =>
        positionAtTorchEdge(
          enemy,
          speed,
          dt,
          state,
          sys,
          context,
          band,
          clearShot(),
          move,
        )
    : undefined;
  const hit = (damage: number) =>
    strike(
      state,
      sys,
      currentTarget,
      damage,
      events,
      currentEnemy.id,
      currentEnemy,
      currentEnemy.enemyId,
    );
  let hooks: Parameters<typeof updateBossCombat>[3];
  const windupMultiplier = difficultyModifiers(state).enemyWindupMultiplier;
  const makeHooks = (config: EnemyDef): typeof hooks => ({
    config,
    windupMultiplier,
    distance: 0,
    tileSize,
    moveBy: move,
    pursue,
    clearPath: clearShot,
    emitEvent: (type, x, y, payload) =>
      events.push(makeEvent(type, x, y, payload)),
    checkPlayerHit: (
      source,
      reach = ENEMY_RADIUS + HERO_RADIUS + 3,
      damage = hooks.config.attackDamage,
      coneDeg?: number,
    ) =>
      (coneDeg
        ? inCone(
            source.x,
            source.y,
            source.dirX,
            source.dirY,
            currentTarget.x,
            currentTarget.y,
            reach,
            coneDeg,
            HERO_RADIUS,
          )
        : Math.hypot(currentTarget.x - source.x, currentTarget.y - source.y) <=
          reach) &&
      clearPath(
        state,
        sys,
        source.x,
        source.y,
        currentTarget.x,
        currentTarget.y,
      ) &&
      hit(damage),
    spawnEnemyThreat: (
      source,
      aim,
      attack,
      damage = hooks.config.attackDamage,
    ) => spawnThreat(state, sys, events, source, aim, attack, damage),
  });
  const updateSpecial = (
    special: AdventureSpecialBehavior | undefined,
    enemy: EnemyState,
    config: EnemyDef,
  ) =>
    special?.onUpdate?.(enemy, {
      state,
      sys,
      config,
      dt,
      events,
      distance: Math.hypot(state.hero.x - enemy.x, state.hero.y - enemy.y),
    });
  for (const id in state.enemiesById) {
    const enemy = state.enemiesById[id];
    const config = sys.data.enemies.get(enemy.enemyId);
    if (!config || enemy.hp <= 0) continue;
    const special = getAdventureSpecial(enemy.enemyId, config.specialKey);
    if (special?.isUnlocked && !special.isUnlocked(enemy, state, sys)) continue;
    tickEnemyImpact(enemy, dt, move);
    const boss = adventure && isBossCombatEnemy(enemy, config);
    if (boss && enemy.bossFsm?.phase === "staggered") {
      updateSpecial(special, enemy, config);
      tickBossStagger(enemy, config, dt, events);
      continue;
    }
    if (enemy.blindUntil !== undefined) {
      if (state.elapsedSec < enemy.blindUntil) continue;
      enemy.blindUntil = undefined;
      enemy.phase = "idle";
    }
    const withdrawing =
      state.tension?.phase === "relief" &&
      enemy.spawnId === TENSION_SCOUT_SPAWN;
    const target = withdrawing
      ? undefined
      : selectTarget(state, sys, enemy, config);
    if (!target) {
      if (boss) resetBossTarget(enemy);
      enemy.phase = "idle";
      enemy.retreating = false;
      // An approaching raid marches toward its objective until something comes into view.
      const marching =
        !withdrawing &&
        enemy.nightRound !== null &&
        factionOf(config) !== "neutral" &&
        (!config.activeWindow ||
          config.activeWindow === "any" ||
          config.activeWindow === state.phase);
      const dx = (marching ? state.hero.x : enemy.homeX) - enemy.x;
      const dy = (marching ? state.hero.y : enemy.homeY) - enemy.y;
      const scale = Math.min(
        1,
        (config.moveSpeedPxPerSec * dt) / (Math.hypot(dx, dy) || 1),
      );
      if (dx || dy) (marching ? pursue : move)(enemy, dx * scale, dy * scale);
      continue;
    }
    const skirting = enemy.phase === "SKIRT_LIGHT";
    if (config.fearLightThreshold !== undefined) {
      if (skirtLight(enemy, config, target, light, dt, tileSize, move))
        continue;
    }
    const distance = Math.hypot(target.x - enemy.x, target.y - enemy.y);
    if (updateSpecial(special, enemy, config) === true) {
      continue;
    }
    currentEnemy = enemy;
    currentTarget = target;
    const chasingHero = target === state.hero;
    const rangeTactic =
      chasingHero && (boss || rangedEnemy(config)) ? edge : undefined;
    shadowFlank = config.shadowFlank === true;
    const flank =
      adventure &&
      chasingHero &&
      !enemy.retreating &&
      meleeEnemy(config) &&
      (shadowFlank || pack >= 2);
    const chase = chasingHero ? (flank ? approach : pursue) : move;
    if (boss) {
      hooks ??= makeHooks(config);
      hooks.config = config;
      hooks.distance = distance;
      hooks.moveBy = move;
      hooks.pursue = chase;
      hooks.positionRanged = rangeTactic;
      updateBossCombat(
        enemy,
        target,
        dt,
        hooks,
        events,
        skirting && enemy.retreating,
      );
      continue;
    }
    if (enemy.phase === "idle") {
      enemy.phase = "chase";
      continue;
    }
    if (
      enemy.phase === "chase" &&
      chasingHero &&
      !rangeTactic &&
      distance < 6 * tileSize &&
      !clearPath(state, sys, enemy.x, enemy.y, target.x, target.y)
    ) {
      const scale = (config.moveSpeedPxPerSec * dt) / (distance || 1);
      chase(enemy, (target.x - enemy.x) * scale, (target.y - enemy.y) * scale);
      continue;
    }
    if (!config.seedType) {
      updateLegacyEnemy(
        enemy,
        config,
        dt,
        state,
        sys,
        events,
        target,
        hit,
        flank || rangeTactic
          ? { pursue: chase, positionRanged: rangeTactic }
          : undefined,
      );
      continue;
    }
    if (enemy.phase !== "chase") enemy.phaseSec -= dt;
    if (enemy.phase === "recovery" && enemy.phaseSec <= 0) {
      enemy.phase = "chase";
      if (enemy.retreating) continue;
    }
    hooks ??= makeHooks(config);
    hooks.config = config;
    hooks.distance = distance;
    hooks.positionRanged = rangeTactic;
    hooks.moveBy = enemy.phase === "chase" && !enemy.retreating ? chase : move;
    enemySeeds[config.seedType].update(enemy, dt, target, hooks);
  }
  updateProjectiles(state, sys, dt, (p, target) =>
    strike(
      state,
      sys,
      target,
      p.damage,
      events,
      p.sourceId ?? "projectile",
      (p.bossStrike && state.enemiesById[p.sourceId ?? ""]) || {
        x: p.x - p.vx,
        y: p.y - p.vy,
      },
      "projectile",
      p,
    ),
  );
}
