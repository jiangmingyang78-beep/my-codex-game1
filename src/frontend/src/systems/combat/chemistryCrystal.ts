import { chemistryCue } from "@/core/chemistryCue";
import { chemistryRules as rules } from "@/core/elementAttributes";
import type { GameEvent, RunState, Systems } from "@/core/types";
import {
  inkBreakPolarity,
  recordInkChain,
} from "@/features/ink/sim/inkCounter";
import {
  getInkState,
  heroCombatPolarity,
  isInsideInkSeal,
} from "@/features/ink/sim/inkPolarity";
import { chargeInkRift } from "@/features/ink/sim/inkRift";
import { applyChill } from "../buffs";
import { inCone } from "./combatMath";
import { hitEnemy } from "./enemyDamage";
import { clearPath } from "./enemyThreats";

export function breakNearbyCrystal(
  state: RunState,
  sys: Systems,
  range: number,
  events: GameEvent[],
  arc?: number,
): boolean {
  const { hero, elements } = state;
  const { tileSize: size } = sys.world;
  const tx = Math.floor(hero.x / size);
  const ty = Math.floor(hero.y / size);
  if (!elements.chemistry.enabled || isInsideInkSeal(state, tx, ty))
    return false;
  let picked: { tx: number; ty: number; x: number; y: number } | undefined;
  let distance = range;
  elements.chemistry.visitCrystals(tx, ty, range / size + 1, (tile) => {
    const x = (tile.x + 0.5) * size;
    const y = (tile.y + 0.5) * size;
    const d = Math.hypot(x - hero.x, y - hero.y);
    if (
      d > distance ||
      isInsideInkSeal(state, tile.x, tile.y) ||
      (arc !== undefined &&
        !inCone(
          hero.x,
          hero.y,
          hero.facingX,
          hero.facingY,
          x,
          y,
          range,
          arc,
          0,
        )) ||
      !clearPath(state, sys, hero.x, hero.y, x, y)
    )
      return;
    distance = d;
    picked = { tx: tile.x, ty: tile.y, x, y };
  });
  if (!picked) return false;
  const { stage } = getInkState(state);
  const { x, y } = picked;
  if (
    !elements.chemistry.breakCrystal(picked.tx, picked.ty, events, stage, hero)
  )
    return false;
  chargeInkRift(state, rules.crystalRiftCharge);
  const polarity =
    arc === undefined
      ? undefined
      : inkBreakPolarity(
          heroCombatPolarity(state, sys),
          rules.crystalPolarity as "black" | "white",
        );
  if (polarity) {
    chemistryCue(events, "polarity_shatter", x, y, stage);
    recordInkChain(state, polarity, events);
  }
  for (const id in state.enemiesById) {
    const enemy = state.enemiesById[id];
    if (
      Math.hypot(enemy.x - x, enemy.y - y) <= rules.pulseRadiusTiles * size &&
      !isInsideInkSeal(
        state,
        Math.floor(enemy.x / size),
        Math.floor(enemy.y / size),
      ) &&
      clearPath(state, sys, x, y, enemy.x, enemy.y) &&
      hitEnemy(state, sys, enemy, rules.pulseDamage, events, undefined, {
        x,
        y,
      }) &&
      enemy.hp > 0
    )
      applyChill(enemy, state.elapsedSec, rules.pulseChillSec, rules.pulseSlow);
  }
  return true;
}
