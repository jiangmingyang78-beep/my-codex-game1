import { EVT, makeEvent } from "@/core/events";
import { getEnemy } from "@/core/gameData";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { isEternalRun } from "../eternal/eternalRuntime";
import {
  dashStartPosition,
  refundDashCooldown,
  resetDashCooldown,
} from "../movement";
import { type MoveOut, moveWithCollision } from "../world/collision";
import { breakBossGuard } from "./bossCombat";
import { ENEMY_RADIUS } from "./combatMath";
import { difficultyModifiers } from "./difficultyContracts";
import { burstRiposteElements } from "./riposteElements";
import {
  RIPOSTE_CONFIG,
  type RiposteArmedPayload,
  type RiposteRuntime,
  type RiposteSource,
  type RiposteTrigger,
  peekRiposteRuntime,
  runtimeFor,
} from "./riposteState";
import { evaluateDashTell } from "./riposteTell";

/** @public Riposte exports retained by the P1b and P2a handoffs. */
export {
  RIPOSTE_CONFIG,
  consumeRiposte,
  getRiposteState,
  isPostureBroken,
  postureDamageMultiplier,
  type ConsumedRiposte,
  type RiposteArmedPayload,
  type RiposteSnapshot,
  type RiposteSource,
  type RiposteStrikePayload,
  type RiposteTrigger,
} from "./riposteState";

const scratch: MoveOut = { x: 0, y: 0 };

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
  const rt = peekRiposteRuntime(state);
  if (!rt || !Number.isFinite(sec) || sec <= 0) return;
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
    const target = state.enemiesById[source.enemyId];
    if (target?.bossFsm) {
      const before = target.bossFsm.parryMask;
      breakBossGuard(target, source.bossStrike, events);
      if (triggerKind === "dash_iframe" && before !== target.bossFsm.parryMask)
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
  const { threatened, bestSource } = evaluateDashTell(
    Object.values(state.enemiesById),
    (enemyId) => getEnemy(sys.data, enemyId),
    state.hero,
    dashOrigin,
    sys.data.tileSize,
    difficultyModifiers(state).enemyWindupMultiplier,
    RIPOSTE_CONFIG.telegraphCommitSec,
    activeRules,
    (enemy) => rt.spentTells.has(enemy),
  );
  if (activeRules && threatened && rt.attemptSec <= 0)
    rt.attemptSec = RIPOSTE_CONFIG.activeDefenseSec;
  return (
    !!bestSource &&
    tryArmRiposteOnMitigate(state, "telegraph_dash", events, bestSource, sys)
  );
}

export {
  lungeForRiposte,
  finishPerfectCounter,
  finishRiposteStrike,
} from "./riposteStrike";
