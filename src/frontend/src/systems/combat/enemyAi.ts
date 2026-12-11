import type { Point } from "@/core/ai/aiTypes";
import type { AttackMove, EnemyDef } from "@/core/dataTypes";
import { EVT, makeEvent } from "@/core/events";
import { withinRadius } from "@/core/spatialHash";
import type { EnemyState, GameEvent, RunState, Systems } from "@/core/types";
import type { Projectile } from "@/core/types";
import { chaseDisplacement } from "../movement";
import { HERO_RADIUS } from "./combatMath";
import { PLAYER, actor } from "./ecology";
import { advanceLunge, moveEnemyBy } from "./enemyMovement";
import { projectilePool, spawnEnemyProjectile } from "./projectilePool";

import { solidAt } from "../world/collision";
import { bossWindupCue } from "./bossFsm";
import { bossPattern } from "./bossMoves";
import { ENEMY_RADIUS, inCone } from "./combatMath";
import { difficultyModifiers } from "./difficultyContracts";

const CONTACT_PX = ENEMY_RADIUS + HERO_RADIUS + 3;

/** Move being used now: single attack, or the boss's alternating move list. */
export function currentMove(def: EnemyDef, e: EnemyState): AttackMove {
  const a = def.attack;
  if (a.type === "alternating" && a.moves?.length)
    return a.moves[e.moveIndex % a.moves.length];
  return a as AttackMove;
}

/** The live attack beat is shared by defense and presentation. */
export function bossEnemyWindup(
  enemy: EnemyState,
  def: EnemyDef,
  windupMultiplier = 1,
) {
  const fsm = enemy.bossFsm;
  if (!fsm) return;
  const move = bossPattern(def, fsm.profile, windupMultiplier).moves[
    fsm.segment
  ];
  const cue = bossWindupCue(fsm, move);
  if (cue) return { move, cue };
}

function intervalFor(def: EnemyDef, e: EnemyState, move: AttackMove): number {
  const a = def.attack;
  if (a.enrage && e.hp / def.maxHp <= a.enrage.hpRatioAtOrBelow)
    return a.enrage.intervalSec;
  return a.intervalSec ?? move.intervalSec ?? 0;
}

function startWindup(
  e: EnemyState,
  target: Point,
  move: AttackMove,
  windupMultiplier: number,
  events: GameEvent[],
): void {
  const dx = target.x - e.x;
  const dy = target.y - e.y;
  const len = Math.hypot(dx, dy) || 1;
  e.dirX = dx / len; // direction is locked here so a sidestep during the telegraph dodges it
  e.dirY = dy / len;
  e.phase = "windup";
  e.phaseSec = move.windupSec * windupMultiplier;
  e.hitDone = false;
  events.push(
    makeEvent(EVT.windup, e.x, e.y, {
      id: e.id,
      enemyId: e.enemyId,
      attack: move.type,
      seconds: e.phaseSec,
    }),
  );
}

function launchProjectile(
  e: EnemyState,
  def: EnemyDef,
  move: AttackMove,
  state: RunState,
  sys: Systems,
): void {
  const speed = move.projectileSpeedPxPerSec ?? 100;
  spawnEnemyProjectile(
    state,
    sys,
    e,
    e.dirX * speed,
    e.dirY * speed,
    move.projectileLifetimeSec ?? 2,
    def.attackDamage,
  );
}

function updateAttack(
  e: EnemyState,
  def: EnemyDef,
  move: AttackMove,
  sec: number,
  state: RunState,
  sys: Systems,
  hero: Point,
  hit: (damage: number) => boolean,
): void {
  const tile = sys.data.tileSize;
  if (e.phaseSec <= sec && !e.hitDone && move.type === "sweep") {
    if (
      inCone(
        e.x,
        e.y,
        e.dirX,
        e.dirY,
        hero.x,
        hero.y,
        (move.rangeTiles ?? 2) * tile,
        move.arcDegrees ?? 100,
        HERO_RADIUS,
      )
    ) {
      if (hit(def.attackDamage) && hero === state.hero && move.lightDamage)
        state.hero.light = Math.max(0, state.hero.light - move.lightDamage);
    }
    e.hitDone = true;
  }
  if (move.type !== "lunge" && move.type !== "charge") return;
  advanceLunge(state, sys, e, move, sec);
  if (!e.hitDone && Math.hypot(hero.x - e.x, hero.y - e.y) <= CONTACT_PX) {
    if (hit(def.attackDamage) && hero === state.hero && move.lightDamage)
      state.hero.light = Math.max(0, state.hero.light - move.lightDamage);
    e.hitDone = true;
  }
}

type LegacyChase = {
  pursue(enemy: EnemyState, dx: number, dy: number): void;
  positionRanged?(enemy: EnemyState, speed: number): boolean;
};

export function updateLegacyEnemy(
  e: EnemyState,
  def: EnemyDef,
  sec: number,
  state: RunState,
  sys: Systems,
  events: GameEvent[],
  hero: Point,
  hit: (damage: number) => boolean,
  chase?: LegacyChase,
): void {
  const tile = sys.data.tileSize;
  const move = currentMove(def, e);
  e.cooldownSec = Math.max(0, e.cooldownSec - sec);
  switch (e.phase) {
    case "chase": {
      if (move.type === "projectile" && chase?.positionRanged) {
        if (
          !chase.positionRanged(e, def.moveSpeedPxPerSec) &&
          e.cooldownSec <= 0
        )
          startWindup(
            e,
            hero,
            move,
            difficultyModifiers(state).enemyWindupMultiplier,
            events,
          );
        return;
      }
      const dx = hero.x - e.x;
      const dy = hero.y - e.y;
      const dist = Math.hypot(dx, dy);
      if (e.cooldownSec <= 0 && dist <= move.triggerRangeTiles * tile) {
        startWindup(
          e,
          hero,
          move,
          difficultyModifiers(state).enemyWindupMultiplier,
          events,
        );
        return;
      }
      if (dist > CONTACT_PX) {
        const v = (def.moveSpeedPxPerSec * sec) / dist;
        const stepX = dx * v;
        const stepY = dy * v;
        if (chase) chase.pursue(e, stepX, stepY);
        else if (hero === state.hero) {
          const path = chaseDisplacement(state, sys, e, stepX, stepY);
          moveEnemyBy(state, sys, e, path.x, path.y);
        } else moveEnemyBy(state, sys, e, stepX, stepY);
      }
      return;
    }
    case "windup":
      e.phaseSec -= sec;
      if (e.phaseSec > 0) return;
      e.phase = "attack";
      e.phaseSec =
        move.type === "projectile"
          ? 0
          : (move.travelSec ?? move.activeSec ?? 0.1);
      if (move.type === "projectile")
        launchProjectile(e, def, move, state, sys);
      return;
    case "attack":
      updateAttack(e, def, move, sec, state, sys, hero, hit);
      e.phaseSec -= sec;
      if (e.phaseSec <= 0) {
        e.phase = "recovery";
        e.phaseSec = move.recoverySec;
      }
      return;
    default:
      e.phaseSec -= sec;
      if (e.phaseSec <= 0) {
        e.cooldownSec = intervalFor(def, e, move);
        e.moveIndex++;
        e.phase = "chase";
      }
  }
}

export function updateProjectiles(
  state: RunState,
  sys: Systems,
  sec: number,
  strike: (p: Projectile, target: Point) => void,
): void {
  const tile = sys.data.tileSize;
  const list = state.projectiles;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.lifeSec -= sec;
    p.x += p.vx * sec;
    p.y += p.vy * sec;
    const wall = solidAt(
      sys.world,
      state.changesByObjectId,
      Math.floor(p.x / tile),
      Math.floor(p.y / tile),
    );
    const target = actor(state, p.targetId ?? PLAYER);
    const hit =
      !wall &&
      target &&
      withinRadius(target.x - p.x, target.y - p.y, HERO_RADIUS + 3);
    if (hit) strike(p, target);
    if (hit || wall || p.lifeSec <= 0) {
      const last = list.pop()!;
      if (last !== p) list[i] = last;
      projectilePool.release(p);
    }
  }
}
