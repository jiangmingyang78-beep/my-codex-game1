import type { Point } from "@/core/ai/aiTypes";
import type { EnemyDef } from "@/core/dataTypes";
import { makeEvent } from "@/core/events";
import { simFeatures } from "@/core/features/featureRegistry";
import { withinRadius } from "@/core/spatialHash";
import type { EnemyState, GameEvent, RunState, Systems } from "@/core/types";
import type { AdventureSpecialBehavior } from "@/entities/adventureSpecialEnemies";
import { isEternalRun } from "../eternal/eternalRuntime";
import { HERO_RADIUS, chaseDisplacement } from "../movement";
import { runContext } from "../world/runContext";
import { heldTorchRadius, syncRunLight } from "../world/runLight";
import type { updateBossCombat } from "./bossCombat";
import { ENEMY_RADIUS, inCone } from "./combatMath";
import { difficultyModifiers } from "./difficultyContracts";
import { snapshotEnemyCrowd } from "./enemyCrowd";
import { moveEnemyBy } from "./enemyMovement";
import { clearPath, spawnThreat, strike } from "./enemyThreats";
import {
  positionAtTorchEdge,
  tacticalPursuit,
  torchBand,
} from "./tacticalMovement";

function reusableEnemyContext(state: RunState, sys: Systems) {
  let tileSize: number;
  let dt: number;
  let events: GameEvent[];
  let context: ReturnType<typeof runContext>;
  let light: ReturnType<typeof syncRunLight>;
  let adventure: boolean;
  let peak: boolean;
  let pack: number;
  let hasBand: boolean;
  const ids: string[] = [];
  const band = torchBand(0);
  const desired = { x: 0, y: 0 };
  const move = (enemy: EnemyState, dx: number, dy: number) =>
    moveEnemyBy(state, sys, enemy, dx, dy);
  const pursue = (enemy: EnemyState, dx: number, dy: number) => {
    const step = chaseDisplacement(state, sys, enemy, dx, dy);
    move(enemy, step.x, step.y);
  };
  let currentTarget: Point = state.hero;
  let currentEnemy: EnemyState;
  let shadowFlank = false;
  const approach = (enemy: EnemyState, dx: number, dy: number) => {
    desired.x = dx;
    desired.y = dy;
    const step = tacticalPursuit(
      enemy,
      desired,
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
  const edge = (enemy: EnemyState, speed: number) =>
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
    );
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
  const makeHooks = (config: EnemyDef): typeof hooks => ({
    config,
    windupMultiplier: difficultyModifiers(state).enemyWindupMultiplier,
    distance: 0,
    tileSize,
    hasTag: (tag) => simFeatures.hasTag(state, tag, sys),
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
        : withinRadius(
            currentTarget.x - source.x,
            currentTarget.y - source.y,
            reach,
          )) &&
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
    sys,
    ids,
    get tileSize() {
      return tileSize;
    },
    get light() {
      return light;
    },
    get adventure() {
      return adventure;
    },
    get pack() {
      return pack;
    },
    move,
    pursue,
    approach,
    get edge() {
      return hasBand ? edge : undefined;
    },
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
    prepare(sec: number, output: GameEvent[]) {
      dt = sec;
      events = output;
      tileSize = sys.data.tileSize;
      context = runContext(state, sys);
      light = syncRunLight(state, sys);
      adventure = !isEternalRun(state);
      peak = adventure && state.tension?.phase === "peak";
      const radius = adventure ? heldTorchRadius(state, sys) : 0;
      hasBand = radius > 0;
      if (hasBand) torchBand(radius, band);
      currentTarget = state.hero;
      pack = snapshotEnemyCrowd(state, sys, context, adventure, tileSize, ids);
      if (hooks) {
        hooks.pursue = pursue;
        hooks.moveBy = move;
        hooks.positionRanged = undefined;
        hooks.windupMultiplier =
          difficultyModifiers(state).enemyWindupMultiplier;
        hooks.tileSize = tileSize;
      }
    },
  };
}

const contexts = new WeakMap<
  RunState,
  ReturnType<typeof reusableEnemyContext>
>();

/** Scratch and hooks are owned by one run and refreshed before dispatching AI. */
export function createEnemyUpdateContext(
  state: RunState,
  sys: Systems,
  dt: number,
  events: GameEvent[],
) {
  let frame = contexts.get(state);
  if (frame?.sys !== sys) {
    frame = reusableEnemyContext(state, sys);
    contexts.set(state, frame);
  }
  frame.prepare(dt, events);
  return frame;
}
