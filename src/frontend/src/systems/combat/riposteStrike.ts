import { EVT, makeEvent } from "@/core/events";
import type { EnemyState, GameEvent, RunState, Systems } from "@/core/types";
import { isEternalRun } from "../eternal/eternalRuntime";
import { INK_LIMITS } from "../ink/inkAbilityConfig";
import {
  PAPER_LIGHT_PREFIX,
  getInkState,
  sampleInkPolarity,
} from "../ink/inkPolarity";
import { HERO_RADIUS, refundDashCooldown } from "../movement";
import { type MoveOut, moveWithCollision } from "../world/collision";
import { ignite } from "../world/runLight";
import { breakBossGuard } from "./bossCombat";
import { angleBetweenDeg } from "./combatMath";
import {
  type ConsumedRiposte,
  RIPOSTE_CONFIG,
  type RiposteStrikePayload,
  runtimeFor,
} from "./riposteState";

const scratch: MoveOut = { x: 0, y: 0 };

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
  const ink = getInkState(state);
  const size = sys.world.tileSize;
  if (
    ink.stage === 4 &&
    sampleInkPolarity(
      state,
      sys,
      Math.floor(hero.x / size),
      Math.floor(hero.y / size),
    ).polarity === "INK_BLACK"
  ) {
    const max = sys.data.balance.stats.light.max;
    const bonus = Math.min(
      max - hero.light,
      max * INK_LIMITS.riposteTorchRestoreRatio,
    );
    hero.light += bonus;
    lightRestored += bonus;
    ink.hpDrainAccum = 0;
    ignite(
      state,
      {
        id: `${PAPER_LIGHT_PREFIX}${hero.x},${hero.y}`,
        x: hero.x,
        y: hero.y,
        radius: size * INK_LIMITS.paperLightRadiusTiles,
      },
      INK_LIMITS.paperLightSec,
    );
    ink.heroPolarity = "PAPER_WHITE";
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
