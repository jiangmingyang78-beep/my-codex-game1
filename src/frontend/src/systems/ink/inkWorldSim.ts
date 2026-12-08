import { EVT, makeEvent } from "@/core/events";
import type { GameEvent, RunState, Systems } from "@/core/types";
import {
  INK_LIMITS,
  INK_STAGES,
  type InkPolarity,
  type InkStage,
} from "./inkAbilityConfig";
import {
  canHarvestInkRift,
  getInkStageSpec,
  getInkState,
  isInsideInkSeal,
  isTileScarred,
  sampleInkPolarity,
} from "./inkPolarity";

export {
  collectInkLights,
  getInkStageSpec,
  getInkState,
  isInsideInkSeal,
  isTileScarred,
  sampleInkPolarity,
  scarKey,
} from "./inkPolarity";

export interface InkHudState {
  stage: InkStage;
  name: string;
  polarity: InkPolarity | null;
  sealActive: boolean;
  reshapeCooldownSec: number;
  erosionSec: number;
  backlashSec: number;
  maxHpPenalty: number;
  scarCount: number;
  riftAvailable: boolean;
}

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
  events.push(
    makeEvent(EVT.inkStageChanged, state.hero.x, state.hero.y, {
      prevStage,
      stage: nextStage,
      name: spec.name,
      revert: false,
    }),
  );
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
  events.push(
    makeEvent(EVT.inkStageChanged, state.hero.x, state.hero.y, {
      prevStage,
      stage: 0,
      name: INK_STAGES[0].name,
      revert: true,
    }),
  );
  events.push(
    makeEvent(EVT.inkBacklash, state.hero.x, state.hero.y, {
      prevStage,
      durationSec: backlashSec,
      damage: backlashDamage,
    }),
  );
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
    events.push(makeEvent(EVT.inkSealToggled, old.x, old.y, { active: false }));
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
  events.push(
    makeEvent(EVT.inkSealToggled, x, y, {
      active: true,
      tx,
      ty,
      radiusTiles: INK_LIMITS.sealRadiusTiles,
    }),
  );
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
  ink.erosionSec = Math.max(0, ink.erosionSec - sec);
  ink.backlashSec = Math.max(0, ink.backlashSec - sec);
  if (ink.stage === 0) {
    ink.hpDrainAccum = 0;
    ink.frostSpikeTimer = 0;
    return;
  }

  const size = sys.world.tileSize;
  const tx = Math.floor(state.hero.x / size);
  const ty = Math.floor(state.hero.y / size);
  const inSeal = isInsideInkSeal(state, tx, ty);
  const spec = INK_STAGES[ink.stage];

  let drainRate = inSeal ? spec.hpDrainPerSec * 0.25 : spec.hpDrainPerSec;
  if (ink.stage === 4) {
    const sample = sampleInkPolarity(state, sys, tx, ty);
    ink.heroPolarity = sample.polarity;
    if (!inSeal && sample.polarity === "PAPER_WHITE") {
      drainRate += INK_LIMITS.paperSoulDrainPerSec;
    }
  }

  if (drainRate > 0) {
    ink.hpDrainAccum += drainRate * sec;
    if (ink.hpDrainAccum >= 1) {
      const pts = Math.floor(ink.hpDrainAccum);
      ink.hpDrainAccum -= pts;
      damage(pts, "ink_drain");
    }
  }

  if (spec.waterFrozen && !inSeal) {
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

export function inkMovementMultiplier(state: RunState, sys: Systems): number {
  const ink = getInkState(state);
  let mult = INK_STAGES[ink.stage].moveMult;
  if (ink.stage === 4) {
    const size = sys.world.tileSize;
    const tx = Math.floor(state.hero.x / size);
    const ty = Math.floor(state.hero.y / size);
    if (!isInsideInkSeal(state, tx, ty)) {
      mult *=
        ink.heroPolarity === "PAPER_WHITE"
          ? INK_LIMITS.paperSpeedMult
          : INK_LIMITS.inkSpeedMult;
    }
  }
  if (ink.erosionSec > 0) mult *= INK_LIMITS.erosionSpeedMult;
  if (ink.backlashSec > 0) mult *= INK_LIMITS.backlashSpeedMult;
  return mult;
}

export function inkAdjustedMaxHp(state: RunState, baseMaxHp: number): number {
  const { maxHpPenalty } = getInkState(state);
  const floor = Math.min(baseMaxHp, INK_LIMITS.minMaxHpFloor);
  return Math.max(floor, baseMaxHp - maxHpPenalty);
}

export const inkRegenBlocked = (
  state: RunState,
  tx: number,
  ty: number,
): boolean =>
  isTileScarred(state, tx, ty) ||
  (getInkStageSpec(state).regenBlocked && !isInsideInkSeal(state, tx, ty));

export const inkBurnImmune = (state: RunState): boolean =>
  getInkStageSpec(state).burnImmune;

export const inkColdFire = (state: RunState): boolean =>
  getInkStageSpec(state).coldFire;

export const inkResistanceMultiplier = (state: RunState): number =>
  getInkStageSpec(state).resistanceZero ? 0 : 1;

export function buildInkHud(state: RunState, sys: Systems): InkHudState {
  const ink = getInkState(state);
  const spec = INK_STAGES[ink.stage];
  return {
    stage: ink.stage,
    name: spec.name,
    polarity: ink.stage === 4 ? ink.heroPolarity : null,
    sealActive: ink.seal?.active === true,
    reshapeCooldownSec: ink.reshapeCooldownSec,
    erosionSec: ink.erosionSec,
    backlashSec: ink.backlashSec,
    maxHpPenalty: ink.maxHpPenalty,
    scarCount: ink.scarMask.size,
    riftAvailable: canHarvestInkRift(state, sys),
  };
}
