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
import { clearPath } from "./combat/enemyThreats";
import { acquireEnemyFrame } from "./combat/enemyUpdateContext";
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
  const frame = acquireEnemyFrame(state, sys);
  frame.active = true;
  try {
    frame.prepare(dt, events);
    updateEnemyFrame(state, sys, dt, events, frame);
  } finally {
    frame.active = false;
  }
}

function updateEnemyFrame(
  state: RunState,
  sys: Systems,
  dt: number,
  events: GameEvent[],
  frame: ReturnType<typeof acquireEnemyFrame>,
) {
  const programs = enemyAiPrograms(sys.data);
  const definitions = sys.data.enemies;
  const { ids, tileSize, light, adventure, pack, moveDirect, hit } = frame;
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
    tickEnemyImpact(enemy, dt, moveDirect);
    if ((enemy.chemistryStatus?.brittle ?? 0) > 0) continue;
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
      frame.updateSpecial(special, enemy, config);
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
      if (dx || dy)
        frame.move(
          enemy,
          dx * scale,
          dy * scale,
          marching ? "pursue" : "direct",
        );
      continue;
    }
    const skirting = enemy.phase === "SKIRT_LIGHT";
    if (config.fearLightThreshold !== undefined) {
      if (skirtLight(enemy, config, target, light, dt, tileSize, moveDirect))
        continue;
    }
    const distance = distance2D(target.x - enemy.x, target.y - enemy.y);
    if (frame.updateSpecial(special, enemy, config) === true) {
      continue;
    }
    const shadowFlank = config.shadowFlank === true;
    frame.select(enemy, target, shadowFlank);
    const chasingHero = target === state.hero;
    const ranged =
      chasingHero && (boss || rangedEnemy(config)) && frame.hasTorchBand;
    const flank =
      adventure &&
      chasingHero &&
      !enemy.retreating &&
      meleeEnemy(config) &&
      (shadowFlank || pack >= 2);
    const chase = chasingHero ? (flank ? "flank" : "pursue") : "direct";
    if (boss) {
      const hooks = frame.hooksFor(config, distance, "direct", chase, ranged);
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
      !ranged &&
      distance < 6 * tileSize &&
      !clearPath(state, sys, enemy.x, enemy.y, target.x, target.y)
    ) {
      const scale = (config.moveSpeedPxPerSec * dt) / (distance || 1);
      frame.move(
        enemy,
        (target.x - enemy.x) * scale,
        (target.y - enemy.y) * scale,
        chase,
      );
      continue;
    }
    if (!config.seedType) {
      if (flank || ranged)
        frame.hooksFor(config, distance, "direct", chase, ranged);
      updateLegacyEnemy(
        enemy,
        config,
        dt,
        state,
        sys,
        events,
        target,
        hit,
        flank || ranged ? frame.legacy : undefined,
      );
      continue;
    }
    if (enemy.phase !== "chase") enemy.phaseSec -= dt;
    if (enemy.phase === "recovery" && enemy.phaseSec <= 0) {
      enemy.phase = "chase";
      if (enemy.retreating) continue;
    }
    const route =
      enemy.phase === "chase" && !enemy.retreating ? chase : "direct";
    const hooks = frame.hooksFor(config, distance, route, chase, ranged);
    runEnemyAi(programs.get(config.id)!, enemy, dt, target, hooks);
  }
  updateProjectiles(state, sys, dt, frame.hitProjectile);
}
