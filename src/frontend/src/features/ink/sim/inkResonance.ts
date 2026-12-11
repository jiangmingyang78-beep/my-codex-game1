import { checkpointMemory } from "@/core/checkpointMemory";
import { remainingEffectTime } from "@/core/gas/gameplayEffects";
import { hashString } from "@/core/rng";
import type { EnemyState, RunState, Systems } from "@/core/types";
import { type EnemyInkPolarity, INK_RESONANCE } from "./inkAbilityConfig";
import { getInkState } from "./inkPolarity";

interface Resonance {
  chainPolarity: EnemyInkPolarity | null;
  chainCount: number;
  chainLevel: number;
  chainDecayTimer: number;
  paperGraceSec: number;
  riftCharge: number;
  combatSec: number;
  pendingBursts: number;
  invertSec: number;
  heldHpPenalty: number;
}

const resonances = checkpointMemory<RunState, Resonance>();

export function inkResonance(state: RunState): Resonance {
  let current = resonances.get(state);
  if (!current) {
    current = {
      chainPolarity: null,
      chainCount: 0,
      chainLevel: 0,
      chainDecayTimer: 0,
      paperGraceSec: 0,
      riftCharge: 0,
      combatSec: 0,
      pendingBursts: 0,
      invertSec: 0,
      heldHpPenalty: 0,
    };
    resonances.set(state, current);
  }
  return current;
}

export function resetInkResonance(state: RunState): void {
  resonances.delete(state);
}

export function addRiftCharge(current: Resonance, charge: number): void {
  current.riftCharge = Math.min(1, current.riftCharge + charge);
}

export function advanceInkResonance(current: Resonance, sec: number): void {
  current.combatSec += sec;
  current.paperGraceSec = remainingEffectTime(current.paperGraceSec, sec);
  current.invertSec = remainingEffectTime(current.invertSec, sec);
  current.chainDecayTimer = remainingEffectTime(current.chainDecayTimer, sec);
  if (current.chainDecayTimer === 0 && current.chainPolarity !== null) {
    current.chainPolarity = null;
    current.chainCount = 0;
    current.chainLevel = 0;
  }
}

export function advanceInkChain(
  current: Resonance,
  polarity: EnemyInkPolarity,
): boolean {
  const { chainLength, chainMaxLevel, chainDecaySec, burstRiftCharge } =
    INK_RESONANCE;
  if (current.chainPolarity !== polarity || current.chainCount >= chainLength) {
    current.chainPolarity = polarity;
    current.chainCount = 0;
  }
  current.chainDecayTimer = chainDecaySec;
  if (++current.chainCount < chainLength) return false;
  current.chainLevel = Math.min(chainMaxLevel, current.chainLevel + 1);
  addRiftCharge(current, burstRiftCharge);
  current.pendingBursts++;
  return true;
}

export function resolveEnemyPolarity(
  configured: EnemyInkPolarity | undefined,
  archetype: string,
  entityId: string,
  combatSec: number,
  swapSec: number,
): EnemyInkPolarity {
  const hash = hashString(archetype || entityId);
  const base = configured ?? (hash & 1 ? "black" : "white");
  if (swapSec <= 0 || (Math.floor(combatSec / swapSec) & 1) === 0) return base;
  return base === "black" ? "white" : "black";
}

export function enemyInkPolarity(
  state: RunState,
  sys: Systems,
  enemy: EnemyState,
): EnemyInkPolarity | undefined {
  if (getInkState(state).stage !== 4) return;
  const def = sys.data.enemies.get(enemy.enemyId);
  const elite =
    enemy.boss ||
    enemy.category === "elite" ||
    def?.seedType === "warden_phase" ||
    def?.attack.type === "alternating";
  return resolveEnemyPolarity(
    def?.inkPolarity,
    enemy.enemyId,
    enemy.id,
    inkResonance(state).combatSec,
    elite ? INK_RESONANCE.eliteSwapSec : 0,
  );
}
