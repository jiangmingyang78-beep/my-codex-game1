import { applyModifier } from "@/core/gas/gameplayEffects";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { ignite } from "@/systems/world/runLight";
import {
  type CombatInkPolarity,
  type EnemyInkPolarity,
  INK_LIMITS,
  INK_RESONANCE,
} from "./inkAbilityConfig";
import { INK_CUE, inkCue } from "./inkCues";
import {
  PAPER_LIGHT_PREFIX,
  getInkState,
  heroCombatPolarity,
  sampleInkPolarity,
} from "./inkPolarity";
import { addRiftCharge, advanceInkChain, inkResonance } from "./inkResonance";

export function inkCounter(state: RunState, sys: Systems): number {
  const ink = getInkState(state);
  const { hero } = state;
  const size = sys.world.tileSize;
  if (
    ink.stage !== 4 ||
    sampleInkPolarity(
      state,
      sys,
      Math.floor(hero.x / size),
      Math.floor(hero.y / size),
    ).polarity !== "INK_BLACK"
  )
    return 0;
  const max = sys.data.balance.stats.light.max;
  const bonus = Math.min(
    max - hero.light,
    max * INK_LIMITS.riposteTorchRestoreRatio,
  );
  hero.light += bonus;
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
  return bonus;
}

/** Returns the damage multiplier for an absorb, or for a regular hit. */
export function inkAbsorbMultiplier(
  hero: CombatInkPolarity | null,
  enemy: EnemyInkPolarity | undefined,
  perfect = false,
): number {
  if (!hero || hero === "neutral" || !enemy || (!perfect && hero !== enemy))
    return 1;
  const reduction = perfect
    ? INK_RESONANCE.perfectReduction
    : INK_RESONANCE.absorbReduction;
  return 1 - reduction;
}

export function inkBreakPolarity(
  hero: CombatInkPolarity | null,
  enemy: EnemyInkPolarity | undefined,
): EnemyInkPolarity | undefined {
  return hero && hero !== "neutral" && hero !== enemy ? enemy : undefined;
}

export function recordInkChain(
  state: RunState,
  polarity: EnemyInkPolarity,
  events: GameEvent[],
): void {
  const current = inkResonance(state);
  const burst = advanceInkChain(current, polarity);
  inkCue(events, INK_CUE.triChain, state.hero.x, state.hero.y, {
    polarity,
    count: current.chainCount,
    level: current.chainLevel,
    burst,
  });
}

export function absorbInkHit(
  state: RunState,
  sys: Systems,
  enemy: EnemyInkPolarity,
  damage: number,
  events: GameEvent[],
  evaded = false,
): number {
  const heroPolarity = heroCombatPolarity(state, sys);
  if (!heroPolarity || heroPolarity === "neutral") return damage;
  const current = inkResonance(state);
  const perfect = current.invertSec > 0;
  if (!perfect && (evaded || heroPolarity !== enemy)) return damage;
  const rules = INK_RESONANCE;
  const { hero } = state;
  const fuelBefore = hero.light;
  hero.light = Math.min(
    sys.data.balance.stats.light.max,
    hero.light + rules.absorbFuel,
  );
  getInkState(state).hpDrainAccum = 0;
  current.paperGraceSec = rules.paperGraceSec;
  addRiftCharge(
    current,
    perfect ? rules.perfectRiftCharge : rules.absorbRiftCharge,
  );
  if (perfect) {
    current.invertSec = 0;
    current.heldHpPenalty = 0;
    inkCue(events, INK_CUE.perfectInvert, hero.x, hero.y, { polarity: enemy });
  }
  inkCue(events, INK_CUE.absorb, hero.x, hero.y, {
    polarity: enemy,
    fuel: hero.light - fuelBefore,
    perfect,
  });
  recordInkChain(state, enemy, events);
  return applyModifier(
    damage,
    "multiply",
    inkAbsorbMultiplier(heroPolarity, enemy, perfect),
  );
}
