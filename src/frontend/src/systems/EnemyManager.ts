import { runEnemyAi } from "@/core/ai/aiRunner";
import { enemyAiPrograms } from "@/core/ai/compileEnemyAi";
import { adventureEnemyDefinition } from "@/core/spatialEncounters";
import { distance2D } from "@/core/spatialHash";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { getAdventureSpecial } from "@/entities/adventureSpecialEnemies";
import { tickEnemyImpact } from "@/shared/monsterCatalog.js";
import {
  resetBossTarget,
  tickBossStagger,
  updateBossCombat,
} from "./combat/bossCombat";
import { isBossCombatEnemy } from "./combat/bossMoves";
import { PLAYER, factionOf, selectTarget } from "./combat/ecology";
import { updateLegacyEnemy, updateProjectiles } from "./combat/enemyAi";
import { meleeEnemy, rangedEnemy } from "./combat/enemyCrowd";
import { clearPath, strike } from "./combat/enemyThreats";
import { createEnemyUpdateContext } from "./combat/enemyUpdateContext";
import { skirtLight } from "./combat/skirtLight";
import { TENSION_SCOUT_SPAWN } from "./combat/tensionDirector";
export { hitEnemy } from "./combat/enemyDamage";
/** @public Validation exports retained by the P2a EnemyManager interface. */
export {
  validateEnemyDrops,
  validateEnemySeeds,
} from "@/core/enemyValidation";
export {
  spawnResidents,
  spawnNightRaid,
  despawnNightRaid,
} from "./combat/enemySpawn";

export function updateEnemies(
  state: RunState,
  sys: Systems,
  dt: number,
  events: GameEvent[],
) {
  const programs = enemyAiPrograms(sys.data);
  const definitions = sys.data.enemies;
  const frame = createEnemyUpdateContext(state, sys, dt, events);
  const {
    ids,
    tileSize,
    light,
    adventure,
    pack,
    move,
    pursue,
    approach,
    edge,
    hit,
    updateSpecial,
  } = frame;
  for (let i = 0; i < ids.length; i++) {
    const enemy = state.enemiesById[ids[i]];
    if (!enemy || enemy.hp <= 0) continue;
    const definition = definitions.get(enemy.enemyId);
    if (!definition) continue;
    const config = adventure
      ? adventureEnemyDefinition(sys, enemy, definition)
      : definition;
    const special = getAdventureSpecial(enemy.enemyId, config.specialKey);
    if (special?.isUnlocked && !special.isUnlocked(enemy, state, sys)) continue;
    tickEnemyImpact(enemy, dt, move);
    const boss =
      adventure &&
      config.aiDriver !== "atomic" &&
      isBossCombatEnemy(enemy, config);
    if (config.aiDriver === "atomic" && enemy.bossFsm) {
      enemy.bossFsm = undefined;
      enemy.phase = "chase";
      enemy.phaseSec = 0;
      enemy.aimX = enemy.aimY = undefined;
      enemy.hitDone = false;
    }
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
        (config.moveSpeedPxPerSec * dt) / (distance2D(dx, dy) || 1),
      );
      if (dx || dy) (marching ? pursue : move)(enemy, dx * scale, dy * scale);
      continue;
    }
    const skirting = enemy.phase === "SKIRT_LIGHT";
    if (config.fearLightThreshold !== undefined) {
      if (skirtLight(enemy, config, target, light, dt, tileSize, move))
        continue;
    }
    const distance = distance2D(target.x - enemy.x, target.y - enemy.y);
    if (updateSpecial(special, enemy, config) === true) {
      continue;
    }
    const shadowFlank = config.shadowFlank === true;
    frame.select(enemy, target, shadowFlank);
    const chasingHero = target === state.hero;
    const rangeTactic =
      chasingHero && (boss || rangedEnemy(config)) ? edge : undefined;
    const flank =
      adventure &&
      chasingHero &&
      !enemy.retreating &&
      meleeEnemy(config) &&
      (shadowFlank || pack >= 2);
    const chase = chasingHero ? (flank ? approach : pursue) : move;
    if (boss) {
      const hooks = frame.hooksFor(config);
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
    const hooks = frame.hooksFor(config);
    hooks.config = config;
    hooks.distance = distance;
    hooks.positionRanged = rangeTactic;
    hooks.moveBy = enemy.phase === "chase" && !enemy.retreating ? chase : move;
    runEnemyAi(programs.get(config.id)!, enemy, dt, target, hooks);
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
