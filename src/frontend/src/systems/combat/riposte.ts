import type { EnemyDef } from "@/core/dataTypes";
import { EVT, makeEvent } from "@/core/events";
import { getEnemy } from "@/core/gameData";
import type { EnemyState, GameEvent, RunState, Systems } from "@/core/types";
import { isEternalRun } from "../eternal/eternalRuntime";
import {
  HERO_RADIUS,
  dashStartPosition,
  refundDashCooldown,
  resetDashCooldown,
} from "../movement";
import { rules } from "../runtimeRules";
import { type MoveOut, moveWithCollision } from "../world/collision";
import type { RiposteElement } from "../world/elementGrid";
import { BOSS_CONTACT_PX, breakBossGuard } from "./bossCombat";
import type { BossStrike } from "./bossFsm";
import type { BossMove } from "./bossMoves";
import { ENEMY_RADIUS, angleBetweenDeg, inCone } from "./combatMath";
import { difficultyModifiers } from "./difficultyContracts";
import { PLAYER } from "./ecology";
import { bossEnemyWindup, currentMove } from "./enemyAi";
import { burstRiposteElements } from "./riposteElements";

export type RiposteTrigger = "telegraph_dash" | "dash_iframe" | "buckler_block";

export interface RiposteArmedPayload {
  trigger: RiposteTrigger;
  durationSec: number;
  elements?: RiposteElement[];
  perfect?: true;
}

export interface RiposteStrikePayload {
  hitCount: number;
  damage: number;
  dirX: number;
  dirY: number;
  rangePx: number;
  lightRestored: number;
  adventure?: true;
}

export interface RiposteSnapshot {
  armed: boolean;
  armedSec: number;
  icdSec: number;
  triggerKind: RiposteTrigger | null;
  attemptSec: number;
  postureBroken: boolean;
  postureBrokenSec: number;
}

export interface RiposteSource {
  x: number;
  y: number;
  enemyId?: string;
  bossStrike?: BossStrike;
  perfect?: boolean;
}

interface PerfectCounter {
  enemyId: string;
  strike: BossStrike;
}

export interface ConsumedRiposte {
  triggerKind: RiposteTrigger | null;
  sourceX: number | null;
  sourceY: number | null;
  perfectCounter?: PerfectCounter;
}

export const RIPOSTE_CONFIG = {
  windowSec: 1.4,
  icdSec: 0.9,
  telegraphCommitSec: 0.25,
  activeDefenseSec: rules.riposte?.activeDefenseSec ?? 0.25,
  postureBrokenSec: rules.riposte?.postureBrokenSec ?? 0.45,
  postureDamageMult: rules.riposte?.postureDamageMult ?? 1.3,
  lungeTiles: 1.6,
  thrustInvulnSec: 0.16,
  rangeBonusTiles: 0.85,
  arcDegrees: 52,
  damageMult: 1.75,
  knockbackSpeed: 210,
  knockbackSec: 0.18,
  lightOnHit: 5,
  dashCooldownRefundSec: 0.45,
  bossDashRefundSec: 0.85,
} as const;

interface KnockbackEntry {
  vx: number;
  vy: number;
  sec: number;
}

interface RiposteRuntime {
  armedSec: number;
  icdSec: number;
  triggerKind: RiposteTrigger | null;
  sourceX: number | null;
  sourceY: number | null;
  perfectCounter?: PerfectCounter;
  knockback: Map<string, KnockbackEntry>;
  attemptSec: number;
  postureBrokenSec: number;
  successfulDash?: { x: number; y: number };
  spentTells: Map<
    EnemyState,
    { id: string; strike?: BossStrike; leftWindup: boolean }
  >;
}

/** In-memory only: riposte state is never persisted in RunState. */
const runtimes = new WeakMap<RunState, RiposteRuntime>();
const scratch: MoveOut = { x: 0, y: 0 };

function runtimeFor(state: RunState): RiposteRuntime {
  let rt = runtimes.get(state);
  if (!rt) {
    rt = {
      armedSec: 0,
      icdSec: 0,
      triggerKind: null,
      sourceX: null,
      sourceY: null,
      knockback: new Map(),
      attemptSec: 0,
      postureBrokenSec: 0,
      spentTells: new Map(),
    };
    runtimes.set(state, rt);
  }
  return rt;
}

/** Read-only snapshot for presentation and HUD layers. */
export function getRiposteState(state: RunState): RiposteSnapshot {
  const rt = runtimes.get(state);
  const armedSec = rt?.armedSec ?? 0;
  const postureBrokenSec = rt?.postureBrokenSec ?? 0;
  return {
    armed: armedSec > 0,
    armedSec,
    icdSec: rt?.icdSec ?? 0,
    triggerKind: armedSec > 0 ? (rt?.triggerKind ?? null) : null,
    attemptSec: rt?.attemptSec ?? 0,
    postureBroken: postureBrokenSec > 0,
    postureBrokenSec,
  };
}

export function isPostureBroken(state: RunState): boolean {
  return (runtimes.get(state)?.postureBrokenSec ?? 0) > 0;
}

export function postureDamageMultiplier(state: RunState): number {
  return isPostureBroken(state) ? RIPOSTE_CONFIG.postureDamageMult : 1;
}

function tickDefense(
  state: RunState,
  rt: RiposteRuntime,
  sec: number,
  events: GameEvent[],
) {
  if (rt.postureBrokenSec > 0) {
    rt.postureBrokenSec = Math.max(0, rt.postureBrokenSec - sec);
    if (rt.postureBrokenSec < 1e-9) rt.postureBrokenSec = 0;
  }
  for (const [enemy, tell] of rt.spentTells) {
    if (
      state.enemiesById[tell.id] !== enemy ||
      enemy.hp <= 0 ||
      (tell.strike
        ? enemy.bossFsm?.cycle !== tell.strike.cycle ||
          enemy.bossFsm.segment !== tell.strike.segment
        : tell.leftWindup && enemy.phase === "windup")
    )
      rt.spentTells.delete(enemy);
    else if (enemy.phase !== "windup") tell.leftWindup = true;
  }
  if (rt.attemptSec <= 0) return;
  const remaining = rt.attemptSec - sec;
  rt.attemptSec = Math.max(0, remaining);
  if (remaining > 1e-9) return;
  rt.attemptSec = 0;
  rt.armedSec = 0;
  rt.postureBrokenSec = Math.max(
    0,
    RIPOSTE_CONFIG.postureBrokenSec + Math.min(0, remaining),
  );
  events.push(
    makeEvent(EVT.postureBroken, state.hero.x, state.hero.y, {
      durationSec: RIPOSTE_CONFIG.postureBrokenSec,
      damageMultiplier: RIPOSTE_CONFIG.postureDamageMult,
    }),
  );
}

/** Advances riposte window/ICD timers and optional knockback movement. */
export function tickRiposte(
  state: RunState,
  sec: number,
  sys?: Systems,
  events: GameEvent[] = [],
): void {
  const rt = runtimes.get(state);
  if (!rt) return;
  tickDefense(state, rt, sec, events);
  rt.armedSec = Math.max(0, rt.armedSec - sec);
  if (rt.armedSec <= 0) {
    rt.triggerKind = null;
    rt.sourceX = null;
    rt.sourceY = null;
    rt.perfectCounter = undefined;
  }
  rt.icdSec = Math.max(0, rt.icdSec - sec);
  if (!sys || rt.knockback.size === 0) return;

  for (const [id, kb] of rt.knockback) {
    const e = state.enemiesById[id];
    if (!e || e.hp <= 0) {
      rt.knockback.delete(id);
      continue;
    }
    const dt = Math.min(sec, kb.sec);
    moveWithCollision(
      sys.world,
      state.changesByObjectId,
      e.x,
      e.y,
      kb.vx * dt,
      kb.vy * dt,
      ENEMY_RADIUS,
      scratch,
    );
    e.x = scratch.x;
    e.y = scratch.y;
    kb.sec -= dt;
    if (kb.sec <= 0) rt.knockback.delete(id);
  }
}

/** Accounts for a boss defense and arms Ember Riposte when its window is available. */
export function tryArmRiposteOnMitigate(
  state: RunState,
  triggerKind: RiposteTrigger,
  events: GameEvent[],
  source?: RiposteSource,
  sys?: Systems,
): boolean {
  const adventure = sys && !isEternalRun(state);
  const rt = runtimeFor(state);
  if (rt.postureBrokenSec > 0) return false;
  const dash = dashStartPosition(state);
  if (triggerKind === "dash_iframe" && dash && dash === rt.successfulDash)
    return false;
  const enemy = source?.enemyId ? state.enemiesById[source.enemyId] : undefined;
  const spent = enemy && rt.spentTells.get(enemy);
  if (
    spent &&
    (!spent.strike ||
      (spent.strike.cycle === source?.bossStrike?.cycle &&
        spent.strike.segment === source.bossStrike.segment))
  )
    return false;
  const active = rt.attemptSec > 0;
  const canArm =
    active || rt.icdSec <= 0 || (adventure && source?.perfect === true);
  const defended =
    triggerKind !== "telegraph_dash" || (canArm && !source?.perfect);
  if (adventure && defended && source?.enemyId && source.bossStrike) {
    const enemy = state.enemiesById[source.enemyId];
    if (enemy?.bossFsm) {
      const before = enemy.bossFsm.parryMask;
      breakBossGuard(enemy, source.bossStrike, events);
      if (triggerKind === "dash_iframe" && before !== enemy.bossFsm.parryMask)
        refundDashCooldown(state, RIPOSTE_CONFIG.bossDashRefundSec);
    }
  }
  if (!canArm) return false;
  rt.armedSec = RIPOSTE_CONFIG.windowSec;
  rt.icdSec = active ? 0 : RIPOSTE_CONFIG.icdSec;
  if (active) {
    rt.attemptSec = 0;
    rt.successfulDash = dash;
    resetDashCooldown(state);
    if (enemy)
      rt.spentTells.set(enemy, {
        id: enemy.id,
        strike: source?.bossStrike,
        leftWindup: enemy.phase !== "windup",
      });
  }
  rt.triggerKind = triggerKind;
  rt.sourceX = source ? source.x : null;
  rt.sourceY = source ? source.y : null;
  rt.perfectCounter =
    adventure && source?.perfect && source.enemyId && source.bossStrike
      ? { enemyId: source.enemyId, strike: source.bossStrike }
      : undefined;
  state.hero.attackCooldownSec = 0;
  const payload: RiposteArmedPayload = {
    trigger: triggerKind,
    durationSec: RIPOSTE_CONFIG.windowSec,
  };
  if (rt.perfectCounter) payload.perfect = true;
  if (adventure) payload.elements = burstRiposteElements(state, sys, events);
  events.push(
    makeEvent(
      EVT.COMBAT_RIPOSTE_ARMED,
      state.hero.x,
      state.hero.y,
      payload as unknown as Record<string, unknown>,
    ),
  );
  return true;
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
) {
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

/** A dash begun in a threatening tell counts as an active defense attempt. */
export function tryArmRiposteOnDash(
  state: RunState,
  sys: Systems,
  events: GameEvent[],
  dashOrigin: { x: number; y: number } = state.hero,
): boolean {
  const rt = runtimeFor(state);
  if (rt.postureBrokenSec > 0) return false;
  const activeRules =
    !isEternalRun(state) && RIPOSTE_CONFIG.postureBrokenSec > 0;
  const tile = sys.data.tileSize;
  const windupMultiplier = difficultyModifiers(state).enemyWindupMultiplier;
  let threatened = false;
  let best: { source: RiposteSource; priority: number } | undefined;
  for (const enemy of Object.values(state.enemiesById)) {
    if (enemy.hp <= 0 || (enemy.targetId && enemy.targetId !== PLAYER))
      continue;
    const fsm = enemy.bossFsm;
    if (!(fsm || enemy.phase === "windup")) continue;
    const def = getEnemy(sys.data, enemy.enemyId);
    const boss = fsm && bossEnemyWindup(enemy, def, windupMultiplier);
    if (fsm && !boss) continue;
    const origin = activeRules || boss ? dashOrigin : state.hero;
    if (
      boss
        ? !inBossTell(enemy, boss.move, origin, tile)
        : !inOrdinaryTell(enemy, def, origin, tile)
    )
      continue;
    threatened = true;
    const timing = boss
      ? boss.cue.parry
      : enemy.phaseSec <= RIPOSTE_CONFIG.telegraphCommitSec
        ? "open"
        : null;
    if (!timing || (activeRules && rt.spentTells.has(enemy))) continue;
    const priority = timing === "perfect" ? 3 : boss ? 2 : 1;
    if (best && best.priority >= priority) continue;
    best = {
      priority,
      source: {
        x: enemy.x,
        y: enemy.y,
        enemyId: enemy.id,
        ...(fsm && { bossStrike: { cycle: fsm.cycle, segment: fsm.segment } }),
        ...(timing === "perfect" && { perfect: true }),
      },
    };
    if (priority === 3) break;
  }
  if (activeRules && threatened && rt.attemptSec <= 0)
    rt.attemptSec = RIPOSTE_CONFIG.activeDefenseSec;
  return (
    !!best &&
    tryArmRiposteOnMitigate(state, "telegraph_dash", events, best.source, sys)
  );
}

/** Consumes an active riposte charge if available, returning its metadata or null. */
export function consumeRiposte(state: RunState): ConsumedRiposte | null {
  const rt = runtimes.get(state);
  if (!rt || rt.armedSec <= 0) return null;
  const meta: ConsumedRiposte = {
    triggerKind: rt.triggerKind,
    sourceX: rt.sourceX,
    sourceY: rt.sourceY,
    perfectCounter: rt.perfectCounter,
  };
  rt.armedSec = 0;
  rt.triggerKind = null;
  rt.sourceX = null;
  rt.sourceY = null;
  rt.perfectCounter = undefined;
  return meta;
}

/** Executes the stepped riposte lunge and grants thrust invulnerability. */
export function lungeForRiposte(
  state: RunState,
  sys: Systems,
  meta: ConsumedRiposte,
): void {
  const { hero } = state;
  const fl = Math.hypot(hero.facingX, hero.facingY) || 1;
  let dx = hero.facingX / fl;
  let dy = hero.facingY / fl;
  if (meta.sourceX !== null && meta.sourceY !== null) {
    const tx = meta.sourceX - hero.x;
    const ty = meta.sourceY - hero.y;
    const tlen = Math.hypot(tx, ty);
    if (tlen > 0 && angleBetweenDeg(dx, dy, tx, ty) <= 75) {
      dx = tx / tlen;
      dy = ty / tlen;
    }
  }
  hero.facingX = dx;
  hero.facingY = dy;
  const steps = 3;
  const stepDist = (RIPOSTE_CONFIG.lungeTiles * sys.data.tileSize) / steps;
  for (let i = 0; i < steps; i++) {
    const prevX = hero.x;
    const prevY = hero.y;
    moveWithCollision(
      sys.world,
      state.changesByObjectId,
      hero.x,
      hero.y,
      dx * stepDist,
      dy * stepDist,
      HERO_RADIUS,
      scratch,
    );
    hero.x = scratch.x;
    hero.y = scratch.y;
    if (Math.hypot(hero.x - prevX, hero.y - prevY) < stepDist * 0.5) break;
  }
  hero.invulnerableSec = Math.max(
    hero.invulnerableSec,
    RIPOSTE_CONFIG.thrustInvulnSec,
  );
}

export function finishPerfectCounter(
  enemy: EnemyState,
  meta: ConsumedRiposte,
  events: GameEvent[],
): void {
  const counter = meta.perfectCounter;
  if (counter?.enemyId === enemy.id && enemy.hp > 0)
    breakBossGuard(enemy, counter.strike, events, true);
}

/** Applies knockback, light restore, dash cooldown refund and emits the strike event. */
export function finishRiposteStrike(
  state: RunState,
  sys: Systems,
  targets: EnemyState[],
  damage: number,
  rangePx: number,
  events: GameEvent[],
): void {
  const rt = runtimeFor(state);
  const { hero } = state;
  for (const e of targets) {
    const live = state.enemiesById[e.id];
    if (!live || live.hp <= 0) continue;
    const kx = live.x - hero.x;
    const ky = live.y - hero.y;
    const klen = Math.hypot(kx, ky);
    const ux = klen > 0 ? kx / klen : hero.facingX;
    const uy = klen > 0 ? ky / klen : hero.facingY;
    rt.knockback.set(live.id, {
      vx: ux * RIPOSTE_CONFIG.knockbackSpeed,
      vy: uy * RIPOSTE_CONFIG.knockbackSpeed,
      sec: RIPOSTE_CONFIG.knockbackSec,
    });
  }
  let lightRestored = 0;
  if (targets.length >= 1) {
    const before = hero.light;
    hero.light = Math.min(
      sys.data.balance.stats.light.max,
      hero.light + RIPOSTE_CONFIG.lightOnHit,
    );
    lightRestored = hero.light - before;
    refundDashCooldown(state, RIPOSTE_CONFIG.dashCooldownRefundSec);
  }
  const payload: RiposteStrikePayload = {
    hitCount: targets.length,
    damage,
    dirX: hero.facingX,
    dirY: hero.facingY,
    rangePx,
    lightRestored,
  };
  if (!isEternalRun(state)) payload.adventure = true;
  events.push(
    makeEvent(
      EVT.COMBAT_RIPOSTE_STRIKE,
      hero.x,
      hero.y,
      payload as unknown as Record<string, unknown>,
    ),
  );
}
