import { chemistryRules } from "@/core/elementAttributes";
import { EVT, makeEvent } from "@/core/events";
import { effectAllowed, remainingEffectTime } from "@/core/gas/gameplayEffects";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { INK_LIMITS, INK_STAGES, type InkStage } from "./inkAbilityConfig";
import { INK_CUE, inkCue } from "./inkCues";
import {
  applyInkDrain,
  applyInkHpPenalty,
  frostSpike,
  inkTags,
} from "./inkEffects";
import { getInkState, sampleInkPolarity } from "./inkPolarity";
import {
  advanceInkResonance,
  inkResonance,
  resetInkResonance,
} from "./inkResonance";

export function stepInkStage(state: RunState, events: GameEvent[]): boolean {
  const ink = getInkState(state);
  if (ink.stage >= 4 || ink.stageCooldownSec > 0) return false;
  const prevStage = ink.stage;
  const nextStage = (ink.stage + 1) as InkStage;
  ink.prevStage = prevStage;
  ink.stage = nextStage;
  ink.stageCooldownSec = INK_LIMITS.stageStepCooldownSec;
  if (nextStage < 4) ink.inverted = false;
  const spec = INK_STAGES[nextStage];
  inkCue(events, INK_CUE.tier, state.hero.x, state.hero.y, {
    prevStage,
    stage: nextStage,
    name: spec.name,
    revert: false,
  });
  return true;
}

export function revertInkColor(
  state: RunState,
  events: GameEvent[],
  damage?: (amount: number, cause: string) => boolean,
): boolean {
  const ink = getInkState(state);
  if (ink.stage === 0) return false;
  const prevStage = ink.stage;
  ink.prevStage = prevStage;
  ink.stage = 0;
  if (prevStage === 4) resetInkResonance(state);
  ink.inverted = false;
  const backlashSec =
    INK_LIMITS.backlashBaseSec + prevStage * INK_LIMITS.backlashPerStageSec;
  ink.backlashSec = Math.max(ink.backlashSec, backlashSec);
  const backlashDamage =
    prevStage >= 3
      ? Math.min(3, Math.floor((prevStage + ink.recentModifiedCells / 30) / 2))
      : 0;
  if (backlashDamage > 0 && damage) damage(backlashDamage, "ink_backlash");
  ink.recentModifiedCells = 0;
  const scrollFinalized = ink.pendingScroll;
  ink.pendingScroll = false;
  inkCue(events, INK_CUE.tier, state.hero.x, state.hero.y, {
    prevStage,
    stage: 0,
    name: INK_STAGES[0].name,
    revert: true,
    scrollFinalized,
  });
  inkCue(events, INK_CUE.backlash, state.hero.x, state.hero.y, {
    prevStage,
    durationSec: backlashSec,
    damage: backlashDamage,
  });
  return true;
}

export function toggleInkSeal(
  state: RunState,
  sys: Systems,
  events: GameEvent[],
): boolean {
  const ink = getInkState(state);
  if (ink.seal?.active) {
    const old = ink.seal;
    ink.seal = null;
    ink.sealBoostSec = undefined;
    inkCue(events, INK_CUE.seal, old.x, old.y, { active: false });
    return true;
  }
  const size = sys.world.tileSize;
  const tx = Math.floor(state.hero.x / size);
  const ty = Math.floor(state.hero.y / size);
  const x = (tx + 0.5) * size;
  const y = (ty + 0.5) * size;
  ink.seal = {
    tx,
    ty,
    x,
    y,
    radiusTiles: INK_LIMITS.sealRadiusTiles,
    active: true,
  };
  inkCue(events, INK_CUE.seal, x, y, {
    active: true,
    tx,
    ty,
    radiusTiles: INK_LIMITS.sealRadiusTiles,
  });
  return true;
}

export function tickInkWorld(
  state: RunState,
  sys: Systems,
  sec: number,
  events: GameEvent[],
  damage: (amount: number, cause: string) => boolean,
): void {
  const ink = getInkState(state);
  ink.stageCooldownSec = Math.max(0, ink.stageCooldownSec - sec);
  ink.reshapeCooldownSec = Math.max(0, ink.reshapeCooldownSec - sec);
  if (ink.sealBoostSec)
    ink.sealBoostSec = remainingEffectTime(ink.sealBoostSec, sec);
  if (ink.spellSeal) {
    ink.spellSeal.remaining = remainingEffectTime(ink.spellSeal.remaining, sec);
    if (!ink.spellSeal.remaining) ink.spellSeal = undefined;
  }
  ink.erosionSec = remainingEffectTime(ink.erosionSec, sec);
  ink.backlashSec = remainingEffectTime(ink.backlashSec, sec);
  if (ink.stage === 0) {
    ink.hpDrainAccum = 0;
    ink.frostSpikeTimer = 0;
    return;
  }

  const size = sys.world.tileSize;
  const tx = Math.floor(state.hero.x / size);
  const ty = Math.floor(state.hero.y / size);

  if (ink.stage === 4) {
    const current = inkResonance(state);
    advanceInkResonance(current, sec);
    if (current.invertSec === 0 && current.heldHpPenalty) {
      const penalty = applyInkHpPenalty(state, sys, current.heldHpPenalty);
      current.heldHpPenalty = 0;
      if (penalty > 0)
        events.push(
          makeEvent(EVT.notice, state.hero.x, state.hero.y, {
            message: `Invert missed · HP Cap -${penalty}`,
            tone: "warn",
          }),
        );
    }
    ink.heroPolarity = sampleInkPolarity(state, sys, tx, ty).polarity;
  }
  const tags = inkTags(state, sys, tx, ty);
  const drainRate = applyInkDrain(ink.stage, tags);

  if (drainRate > 0) {
    ink.hpDrainAccum += drainRate * sec;
    if (ink.hpDrainAccum >= 1) {
      const pts = Math.floor(ink.hpDrainAccum);
      ink.hpDrainAccum -= pts;
      damage(pts, "ink_drain");
    }
  }

  if (
    chemistryRules.adventure.playerSpikeDamage &&
    effectAllowed(tags, frostSpike)
  ) {
    const surface = state.elements.surfaceAt(tx, ty, false);
    const meta = sys.world.getTileMeta?.(tx, ty);
    const onMirror =
      surface === "ice" || surface === "water" || meta?.material === "water";
    if (onMirror) {
      ink.frostSpikeTimer += sec;
      if (ink.frostSpikeTimer >= INK_LIMITS.frostSpikeIntervalSec) {
        ink.frostSpikeTimer -= INK_LIMITS.frostSpikeIntervalSec;
        damage(INK_LIMITS.frostSpikeDamage, "frost_spikes");
        events.push(
          makeEvent(EVT.notice, state.hero.x, state.hero.y, {
            tone: "warn",
            message: "Frost spikes cut underfoot on the dead mirror.",
          }),
        );
      }
    } else ink.frostSpikeTimer = 0;
  } else ink.frostSpikeTimer = 0;
}
