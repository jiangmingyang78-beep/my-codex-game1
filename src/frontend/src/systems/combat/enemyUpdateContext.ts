import type { EnemyDef } from "@/core/dataTypes";
import { makeEvent } from "@/core/events";
import type { EnemyState, GameEvent, RunState, Systems } from "@/core/types";
import type { AdventureSpecialBehavior } from "@/entities/adventureSpecialEnemies";
import type { Point } from "@/entities/enemySeeds";
import { chillSpeed } from "../buffs";
import { isEternalRun } from "../eternal/eternalRuntime";
import { HERO_RADIUS, chaseDisplacement } from "../movement";
import { moveWithCollision } from "../world/collision";
import { runContext } from "../world/runContext";
import { heldTorchRadius, syncRunLight } from "../world/runLight";
import type { updateBossCombat } from "./bossCombat";
import { ENEMY_RADIUS, inCone } from "./combatMath";
import { difficultyModifiers } from "./difficultyContracts";
import { PLAYER } from "./ecology";
import { clearPath, spawnThreat, strike } from "./enemyThreats";
import { torchBand } from "./stealthFlank";
import { positionAtTorchEdge, tacticalPursuit } from "./tacticalMovement";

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

/** Owns one update's crowd snapshot, active target and lazily allocated AI hooks. */
export function createEnemyUpdateContext(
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
  return {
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
    select(enemy: EnemyState, target: Point, flank: boolean) {
      currentEnemy = enemy;
      currentTarget = target;
      shadowFlank = flank;
    },
    hooksFor(config: EnemyDef) {
      hooks ??= makeHooks(config);
      return hooks;
    },
  };
}
