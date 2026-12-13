import type { Point, SeedContext } from "@/core/ai/aiTypes";
import type { EnemyDef } from "@/core/dataTypes";
import { EVT, makeEvent } from "@/core/events";
import type { EnemyState, GameEvent } from "@/core/types";
import {
  type BossStrike,
  advanceBossFsm,
  bossDamageMultiplier,
  bossIsTelling,
  bossWindupCue,
  createBossFsm,
  registerBossParry,
  updateBossTier,
} from "./bossFsm";
import { type BossMove, bossPattern, bossProfileAtHealth } from "./bossMoves";
import { ENEMY_RADIUS, HERO_RADIUS, safeUnit } from "./combatMath";

export const BOSS_CONTACT_PX = ENEMY_RADIUS + HERO_RADIUS + 3;

function syncPhase(enemy: EnemyState): void {
  const fsm = enemy.bossFsm!;
  enemy.phase = bossIsTelling(fsm)
    ? "windup"
    : fsm.phase === "combo"
      ? "attack"
      : fsm.phase === "probe"
        ? "chase"
        : "recovery";
  enemy.phaseSec = fsm.remainingSec;
}

export function resetBossTarget(enemy: EnemyState): void {
  const fsm = enemy.bossFsm;
  if (!fsm || fsm.phase === "probe") return;
  const { tier, cycle, profile } = fsm;
  Object.assign(fsm, createBossFsm(), { tier, cycle, profile });
  enemy.aimX = enemy.aimY = undefined;
}

export function breakBossGuard(
  enemy: EnemyState,
  source: BossStrike,
  events: GameEvent[],
  perfect = false,
): boolean {
  if (!enemy.bossFsm || !registerBossParry(enemy.bossFsm, source, perfect))
    return false;
  enemy.aimX = enemy.aimY = undefined;
  enemy.hitDone = true;
  syncPhase(enemy);
  events.push(
    makeEvent(EVT.bossStaggered, enemy.x, enemy.y, {
      id: enemy.id,
      enemyId: enemy.enemyId,
      durationSec: enemy.bossFsm.remainingSec,
      damageMultiplier: bossDamageMultiplier(enemy.bossFsm),
      perfect,
    }),
  );
  return true;
}

function lockAim(
  enemy: EnemyState,
  target: Point,
  move: BossMove,
  centered: boolean,
  direction: Point,
): void {
  const dir = safeUnit(target.x - enemy.x, target.y - enemy.y, 1, 0, direction);
  enemy.dirX = dir.x;
  enemy.dirY = dir.y;
  if (move.kind === "aoe" || move.kind === "projectile") {
    enemy.aimX = centered ? enemy.x : target.x;
    enemy.aimY = centered ? enemy.y : target.y;
  } else enemy.aimX = enemy.aimY = undefined;
  enemy.hitDone = false;
}

function withinContact(enemy: EnemyState, target: Point): boolean {
  const dx = target.x - enemy.x;
  const dy = target.y - enemy.y;
  return (
    Math.abs(dx) <= BOSS_CONTACT_PX &&
    Math.abs(dy) <= BOSS_CONTACT_PX &&
    Math.hypot(dx, dy) <= BOSS_CONTACT_PX
  );
}

function announceTier(enemy: EnemyState, def: EnemyDef, events: GameEvent[]) {
  if (updateBossTier(enemy.bossFsm!, enemy.hp / def.maxHp))
    events.push(
      makeEvent(EVT.enemyPhaseChanged, enemy.x, enemy.y, {
        id: enemy.id,
        enemyId: enemy.enemyId,
        phaseIndex: 1,
      }),
    );
}

export function tickBossStagger(
  enemy: EnemyState,
  def: EnemyDef,
  dt: number,
  events: GameEvent[],
): void {
  const fsm = enemy.bossFsm!;
  announceTier(enemy, def, events);
  advanceBossFsm(fsm, dt, false, bossPattern(def, fsm.profile).moves);
  syncPhase(enemy);
}

interface BossContext extends SeedContext<EnemyState> {
  pursue(enemy: EnemyState, dx: number, dy: number): void;
  clearPath(): boolean;
  direction?: Point;
}

export function updateBossCombat(
  enemy: EnemyState,
  target: Point,
  dt: number,
  ctx: BossContext,
  events: GameEvent[],
  baited = false,
): void {
  enemy.bossFsm ??= createBossFsm();
  const fsm = enemy.bossFsm;
  const { config: def, distance, tileSize, direction = { x: 0, y: 0 } } = ctx;
  announceTier(enemy, def, events);
  if (fsm.phase === "probe") {
    if (baited) fsm.remainingSec = 0;
    fsm.profile = bossProfileAtHealth(def, enemy.hp);
    if (def.phases) enemy.wardenPhase = fsm.profile;
  }
  const pattern = bossPattern(def, fsm.profile, ctx.windupMultiplier);
  const current = pattern.moves[fsm.segment];
  const anchored = def.specialKey === "immobile_turret";
  if (
    fsm.phase === "combo" &&
    fsm.striking &&
    (current.kind === "lunge" || current.kind === "charge")
  ) {
    const distancePx =
      (current.reachTiles * tileSize * Math.min(dt, fsm.remainingSec)) /
      current.activeSec;
    if (!anchored)
      ctx.moveBy(enemy, enemy.dirX * distancePx, enemy.dirY * distancePx);
    if (!enemy.hitDone && withinContact(enemy, target) && ctx.clearPath()) {
      enemy.hitDone = true;
      ctx.checkPlayerHit(enemy, BOSS_CONTACT_PX, current.damage);
      if (!fsm.striking) return; // A successful defense can break the guard during contact.
    }
  }

  const opener = pattern.moves[0];
  const ranged =
    !anchored && (opener.kind === "projectile" || opener.kind === "aoe")
      ? ctx.positionRanged
      : undefined;
  const ready =
    fsm.phase === "probe" &&
    (ranged
      ? !ranged(enemy, pattern.speed)
      : distance <= opener.triggerTiles * tileSize && ctx.clearPath());
  const cue = advanceBossFsm(fsm, dt, ready, pattern.moves);
  syncPhase(enemy);
  if (fsm.phase === "probe" && !anchored && !ranged) {
    const dir = safeUnit(
      target.x - enemy.x,
      target.y - enemy.y,
      1,
      0,
      direction,
    );
    enemy.dirX = dir.x;
    enemy.dirY = dir.y;
    const step = pattern.speed * dt;
    if (!ready) ctx.pursue(enemy, dir.x * step, dir.y * step);
    else {
      const side = fsm.cycle % 2 ? -1 : 1;
      ctx.moveBy(
        enemy,
        -dir.y * side * step * 0.48,
        dir.x * side * step * 0.48,
      );
    }
  } else if (cue === "tell") {
    const move = pattern.moves[fsm.segment];
    lockAim(enemy, target, move, fsm.segment === 2, direction);
    events.push(
      makeEvent(EVT.windup, enemy.x, enemy.y, {
        id: enemy.id,
        enemyId: enemy.enemyId,
        attack: move.kind,
        seconds: fsm.durationSec,
        ...(bossWindupCue(fsm, move)?.delayed && { delayedSlash: true }),
        segment: fsm.segment + 1,
        tier: fsm.tier,
      }),
    );
  } else if (cue === "strike") {
    const move = pattern.moves[fsm.segment];
    if (move.kind === "sweep")
      ctx.checkPlayerHit(
        enemy,
        move.reachTiles * tileSize,
        move.damage,
        move.arcDegrees,
      );
    else if (move.kind === "aoe" || move.kind === "projectile")
      ctx.spawnEnemyThreat(
        enemy,
        { x: enemy.aimX ?? target.x, y: enemy.aimY ?? target.y },
        {
          mode: move.kind,
          radiusTiles: move.reachTiles,
          projectileSpeedPxPerSec: move.projectileSpeed,
          projectileLifetimeSec: move.projectileLifetime,
        },
        move.damage,
      );
  }
}
