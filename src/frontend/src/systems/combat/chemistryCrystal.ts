import { chemistryRules as rules } from "@/core/elementAttributes";
import { simFeatures } from "@/core/features/featureRegistry";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { applyChill } from "../buffs";
import { inCone } from "./combatMath";
import { hitEnemy } from "./enemyDamage";
import { clearPath } from "./enemyThreats";

function blocksPulse(state: RunState, tx: number, ty: number): boolean {
  return simFeatures.modify(state, "blocksPulse", 0, undefined, tx, ty) !== 0;
}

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
  if (!elements.chemistry.enabled || blocksPulse(state, tx, ty)) return false;
  let picked: { tx: number; ty: number; x: number; y: number } | undefined;
  let distance = range;
  elements.chemistry.visitCrystals(tx, ty, range / size + 1, (tile) => {
    const x = (tile.x + 0.5) * size;
    const y = (tile.y + 0.5) * size;
    const d = Math.hypot(x - hero.x, y - hero.y);
    if (
      d > distance ||
      blocksPulse(state, tile.x, tile.y) ||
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
  const stage = simFeatures.modify(state, "chemistryStage", 0);
  const { x, y } = picked;
  if (
    !elements.chemistry.breakCrystal(picked.tx, picked.ty, events, stage, hero)
  )
    return false;
  simFeatures.onBeforeDamage(
    state,
    sys,
    { kind: "crystal", x, y, stage, melee: arc !== undefined },
    events,
  );
  for (const id in state.enemiesById) {
    const enemy = state.enemiesById[id];
    if (
      Math.hypot(enemy.x - x, enemy.y - y) <= rules.pulseRadiusTiles * size &&
      !blocksPulse(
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
