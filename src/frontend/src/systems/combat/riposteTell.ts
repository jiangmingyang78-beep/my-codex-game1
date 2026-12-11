import type { EnemyDef } from "@/core/dataTypes";
import type { EnemyState, RunState, Systems } from "@/core/types";
import { HERO_RADIUS } from "../movement";
import { BOSS_CONTACT_PX } from "./bossCombat";
import type { BossStrike } from "./bossFsm";
import type { BossMove } from "./bossMoves";
import { inCone } from "./combatMath";
import { PLAYER } from "./ecology";
import { bossEnemyWindup, currentMove } from "./enemyAi";
import type { RiposteSource } from "./riposteState";

export interface DashTellEvaluation {
  threatened: boolean;
  bestSource?: RiposteSource;
}

function inSegment(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  lenPx: number,
  halfW: number,
  px: number,
  py: number,
): boolean {
  const dlen = Math.hypot(dx, dy);
  if (dlen === 0 || lenPx <= 0) return false;
  const ux = dx / dlen;
  const uy = dy / dlen;
  const proj = (px - ox) * ux + (py - oy) * uy;
  const t = Math.max(0, Math.min(lenPx, proj));
  const cx = ox + ux * t;
  const cy = oy + uy * t;
  return Math.hypot(px - cx, py - cy) <= halfW;
}

function inBossTell(
  enemy: EnemyState,
  move: Pick<BossMove, "kind" | "reachTiles" | "arcDegrees">,
  at: { x: number; y: number },
  tile: number,
): boolean {
  const reach = move.reachTiles * tile;
  if (move.kind === "sweep")
    return inCone(
      enemy.x,
      enemy.y,
      enemy.dirX,
      enemy.dirY,
      at.x,
      at.y,
      reach,
      move.arcDegrees,
      HERO_RADIUS,
    );
  const aimX = enemy.aimX ?? enemy.x;
  const aimY = enemy.aimY ?? enemy.y;
  if (move.kind === "aoe") return Math.hypot(at.x - aimX, at.y - aimY) <= reach;
  if (move.kind === "projectile") {
    const dx = aimX - enemy.x;
    const dy = aimY - enemy.y;
    return inSegment(
      enemy.x,
      enemy.y,
      dx,
      dy,
      Math.hypot(dx, dy),
      HERO_RADIUS + 3,
      at.x,
      at.y,
    );
  }
  return inSegment(
    enemy.x,
    enemy.y,
    enemy.dirX,
    enemy.dirY,
    reach,
    BOSS_CONTACT_PX,
    at.x,
    at.y,
  );
}

function inOrdinaryTell(
  enemy: EnemyState,
  def: EnemyDef,
  at: { x: number; y: number },
  tile: number,
): boolean {
  if (def.seedType === "stalk_melee")
    return inBossTell(
      enemy,
      { kind: "sweep", reachTiles: def.attack.reachTiles!, arcDegrees: 130 },
      at,
      tile,
    );
  if (def.seedType === "ranged_telegraph" && enemy.aimX !== undefined)
    return inBossTell(
      enemy,
      {
        kind: def.attack.mode === "aoe" ? "aoe" : "projectile",
        reachTiles: def.attack.radiusTiles ?? 1.2,
        arcDegrees: 0,
      },
      at,
      tile,
    );
  const move = currentMove(def, enemy);
  if (move.type === "sweep")
    return inBossTell(
      enemy,
      {
        kind: "sweep",
        reachTiles: move.rangeTiles ?? 2,
        arcDegrees: move.arcDegrees ?? 100,
      },
      at,
      tile,
    );
  if (
    move.type === "lunge" ||
    move.type === "charge" ||
    move.type === "projectile"
  ) {
    const shot = move.type === "projectile";
    const reach = shot
      ? (move.projectileSpeedPxPerSec ?? 100) *
        (move.projectileLifetimeSec ?? 2)
      : (move.distanceTiles ?? move.rangeTiles ?? move.triggerRangeTiles) *
        tile;
    return inSegment(
      enemy.x,
      enemy.y,
      enemy.dirX,
      enemy.dirY,
      reach,
      shot ? HERO_RADIUS + 7 : BOSS_CONTACT_PX,
      at.x,
      at.y,
    );
  }
  return false;
}

/** Evaluates threatening windups around a dash origin and returns the highest-priority riposte source. */
export function evaluateDashTell(
  enemies: Iterable<EnemyState>,
  getEnemyDef: (enemyId: string) => EnemyDef,
  heroPos: { x: number; y: number },
  dashOrigin: { x: number; y: number },
  tile: number,
  windupMultiplier: number,
  telegraphCommitSec: number,
  activeRules: boolean,
  isSpent: (enemy: EnemyState) => boolean,
): DashTellEvaluation {
  let threatened = false;
  let best: { source: RiposteSource; priority: number } | undefined;
  for (const enemy of enemies) {
    if (enemy.hp <= 0 || (enemy.targetId && enemy.targetId !== PLAYER))
      continue;
    const fsm = enemy.bossFsm;
    if (!(fsm || enemy.phase === "windup")) continue;
    const def = getEnemyDef(enemy.enemyId);
    const boss = fsm && bossEnemyWindup(enemy, def, windupMultiplier);
    if (fsm && !boss) continue;
    const origin = activeRules || boss ? dashOrigin : heroPos;
    if (
      boss
        ? !inBossTell(enemy, boss.move, origin, tile)
        : !inOrdinaryTell(enemy, def, origin, tile)
    )
      continue;
    threatened = true;
    const timing = boss
      ? boss.cue.parry
      : enemy.phaseSec <= telegraphCommitSec
        ? "open"
        : null;
    if (!timing || (activeRules && isSpent(enemy))) continue;
    const priority = timing === "perfect" ? 3 : boss ? 2 : 1;
    if (best && best.priority >= priority) continue;
    const bossStrike: BossStrike | undefined = fsm
      ? { cycle: fsm.cycle, segment: fsm.segment }
      : undefined;
    best = {
      priority,
      source: {
        x: enemy.x,
        y: enemy.y,
        enemyId: enemy.id,
        ...(bossStrike && { bossStrike }),
        ...(timing === "perfect" && { perfect: true }),
      },
    };
    if (priority === 3) break;
  }
  return { threatened, bestSource: best?.source };
}

/** The cast only holds its HP cost when a telegraph or a live shot can reach the hero. */
export function hasInkCounterThreat(
  state: RunState,
  sys: Systems,
  windowSec: number,
): boolean {
  const { hero } = state;
  for (const shot of state.projectiles) {
    if (shot.targetId && shot.targetId !== PLAYER) continue;
    if (
      Math.hypot(hero.x - shot.x, hero.y - shot.y) <= HERO_RADIUS + 3 ||
      inSegment(
        shot.x,
        shot.y,
        shot.vx,
        shot.vy,
        Math.hypot(shot.vx, shot.vy) * Math.min(windowSec, shot.lifeSec),
        HERO_RADIUS + 3,
        hero.x,
        hero.y,
      )
    )
      return true;
  }
  for (const id in state.enemiesById) {
    const enemy = state.enemiesById[id];
    if (enemy.hp <= 0 || (enemy.targetId && enemy.targetId !== PLAYER))
      continue;
    const def = sys.data.enemies.get(enemy.enemyId);
    if (!def) continue;
    const tile = sys.world.tileSize;
    if (
      enemy.phase === "attack" &&
      !enemy.hitDone &&
      Math.hypot(hero.x - enemy.x, hero.y - enemy.y) <= BOSS_CONTACT_PX
    )
      return true;
    if (enemy.bossFsm) {
      const boss = bossEnemyWindup(enemy, def);
      if (
        boss &&
        enemy.bossFsm.remainingSec <= windowSec &&
        inBossTell(enemy, boss.move, hero, tile)
      )
        return true;
    } else if (
      enemy.phase === "windup" &&
      enemy.phaseSec <= windowSec &&
      inOrdinaryTell(enemy, def, hero, tile)
    )
      return true;
  }
  return false;
}
