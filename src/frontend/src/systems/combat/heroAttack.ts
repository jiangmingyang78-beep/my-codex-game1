import { EVT, makeEvent } from "@/core/events";
import { getHero } from "@/core/gameData";
import { drawStream } from "@/core/rngStreams";
import { combatFocus, wetWorkMultiplier } from "@/core/survivalCouplingSystem";
import type { EnemyState, GameEvent, RunState, Systems } from "@/core/types";
import { applyBurn, attackSpeedMultiplier, restoreTorchFuel } from "../buffs";
import { countOf } from "../inventory";
import { ownedStatBonus } from "../itemEffects";
import { detonateOilBarrel } from "../world/arenaBarrels";
import { detonateResinBarrel } from "../world/regionEffects";
import {
  TORCH_FLARE,
  dimBackstabReady,
  spendDimBackstab,
  torchStance,
} from "../world/torchStance";
import { breakNearbyCrystal } from "./chemistryCrystal";
import { ENEMY_RADIUS, inCone } from "./combatMath";
import { PLAYER } from "./ecology";
import { emberBoonModifiers } from "./emberBoons";
import { hitEnemy } from "./enemyDamage";
import {
  RIPOSTE_CONFIG,
  consumeRiposte,
  finishPerfectCounter,
  finishRiposteStrike,
  lungeForRiposte,
} from "./riposte";

const NO_TARGETS: readonly EnemyState[] = [];

export interface Weapon {
  damage: number;
  rangeTiles: number;
  arcDegrees: number;
  cooldownSec: number;
}

/** Base hero stats overridden by owned equipment (iron spear: damage 2, range 1.75). */
export function currentWeapon(state: RunState, sys: Systems): Weapon {
  const h = sys.data.balance.hero;
  const w: Weapon = {
    damage: h.attackDamage,
    rangeTiles: h.attackRangeTiles,
    arcDegrees: h.attackArcDegrees,
    cooldownSec: h.attackCooldownSec / attackSpeedMultiplier(state),
  };
  for (const item of sys.data.itemList) {
    if (item.effects.length === 0 || countOf(state.inventory, item.id) <= 0)
      continue;
    for (const e of item.effects) {
      if (e.trigger === "owned" && e.type === "set_combat_stat") {
        if (e.stat === "attackDamage") w.damage = e.value;
        else w.rangeTiles = e.value;
      }
    }
  }
  w.damage +=
    ownedStatBonus(sys.data, state.inventory, "attackDamage") +
    (getHero(sys.data, state.heroId).traits.attackDamageDelta ?? 0);
  return w;
}

/**
 * Swings in the facing direction when off cooldown. Every enemy inside the 100 degree cone
 * and weapon range takes damage; lethal hits go through defeatEnemy (loot, rewards).
 */
export function heroAttack(
  state: RunState,
  sys: Systems,
  events: GameEvent[],
): boolean {
  const { hero } = state;
  if (hero.attackCooldownSec > 0) return false;
  const w = currentWeapon(state, sys);
  hero.attackCooldownSec =
    w.cooldownSec * wetWorkMultiplier(state.survivalCondition);
  hero.attackAnimSec = 0.18;
  const riposte = consumeRiposte(state);
  if (riposte) lungeForRiposte(state, sys, riposte);
  events.push(
    makeEvent(EVT.swing, hero.x, hero.y, {
      dx: hero.facingX,
      dy: hero.facingY,
    }),
  );
  const range =
    (w.rangeTiles + (riposte ? RIPOSTE_CONFIG.rangeBonusTiles : 0)) *
    sys.data.tileSize;
  const arc = riposte ? RIPOSTE_CONFIG.arcDegrees : w.arcDegrees;
  const damage = riposte
    ? Math.ceil(w.damage * RIPOSTE_CONFIG.damageMult)
    : w.damage;
  let targets: EnemyState[] | undefined;
  for (const id in state.enemiesById) {
    const e = state.enemiesById[id];
    if (
      e.hp > 0 &&
      inCone(
        hero.x,
        hero.y,
        hero.facingX,
        hero.facingY,
        e.x,
        e.y,
        range,
        arc,
        ENEMY_RADIUS,
      )
    ) {
      targets ??= [];
      targets.push(e);
    }
  }
  let landed: EnemyState[] | undefined;
  const flare = torchStance(state).stance === "flare";
  const { dimBackstabDamage, dimBackstabFuel, flareBurnSec } =
    emberBoonModifiers(state, sys.data.emberBoons);
  for (const e of targets ?? NO_TARGETS) {
    const critical =
      dimBackstabDamage > 0 &&
      dimBackstabReady(state) &&
      e.targetId !== PLAYER &&
      !(e.threatId === PLAYER && (e.threatUntil ?? 0) > state.elapsedSec) &&
      inCone(
        e.x,
        e.y,
        -e.dirX,
        -e.dirY,
        hero.x,
        hero.y,
        range + ENEMY_RADIUS,
        120,
        0,
      );
    const dealt = critical
      ? Math.ceil(damage * (1 + dimBackstabDamage))
      : damage;
    const focus = combatFocus(state.survivalCondition, () =>
      drawStream(state, "combat"),
    );
    if (!hitEnemy(state, sys, e, dealt * focus, events, PLAYER, hero, true))
      continue;
    if (riposte) {
      landed ??= [];
      landed.push(e);
      finishPerfectCounter(e, riposte, events);
    }
    if (critical) {
      spendDimBackstab(state);
      restoreTorchFuel(state, sys, dimBackstabFuel);
      events.push(
        makeEvent(EVT.notice, e.x, e.y, { message: "Critical backstab!" }),
      );
    }
    if (
      flare &&
      e.hp > 0 &&
      applyBurn(
        e,
        state.elapsedSec,
        TORCH_FLARE.burnSec + flareBurnSec,
        sys.data.enemies.get(e.enemyId)?.elementResistance,
      )
    ) {
      state.elements.chemistry.requestHeat(
        Math.floor(e.x / sys.world.tileSize),
        Math.floor(e.y / sys.world.tileSize),
      );
      events.push(makeEvent(EVT.campEmber, e.x, e.y, { count: 4 }));
    }
  }
  for (const o of sys.world.objectList) {
    if (
      (o.kind === "explosive_barrel" || o.kind === "oil_barrel") &&
      !state.changesByObjectId[o.id]?.opened &&
      inCone(
        hero.x,
        hero.y,
        hero.facingX,
        hero.facingY,
        o.x,
        o.y,
        range,
        arc,
        ENEMY_RADIUS,
      )
    ) {
      if (o.kind === "oil_barrel") detonateOilBarrel(state, sys, o, events);
      else detonateResinBarrel(state, sys, o.id, events);
    }
  }
  breakNearbyCrystal(state, sys, range, events, arc);
  if (riposte)
    finishRiposteStrike(state, sys, landed ?? [], damage, range, events);
  return true;
}
