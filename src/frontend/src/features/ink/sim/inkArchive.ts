import { isRecord } from "@/core/saveMigration";
import type { RunState, Systems } from "@/core/types";
import { heroMaxHp } from "@/systems/itemEffects";
import { INK_LIMITS, type InkStage } from "./inkAbilityConfig";
import { inkAdjustedMaxHp } from "./inkEffects";
import {
  type InkSealAnchor,
  getInkState,
  sampleInkPolarity,
  scarKey,
} from "./inkPolarity";

import { inkResonance } from "./inkResonance";

interface InkArchive {
  stage: InkStage;
  seal: InkSealAnchor | null;
  scars: string[];
  maxHpPenalty: number;
  inverted: boolean;
  pendingScroll?: true;
}

export function inkArchive(state: RunState): InkArchive | undefined {
  const ink = getInkState(state);
  if (!ink.stage && !ink.seal && !ink.scarMask.size && !ink.maxHpPenalty)
    return undefined;
  return {
    stage: ink.stage,
    seal: ink.seal ? { ...ink.seal } : null,
    scars: [...ink.scarMask],
    maxHpPenalty:
      ink.maxHpPenalty +
      (ink.stage === 4 ? inkResonance(state).heldHpPenalty : 0),
    inverted: ink.inverted,
    ...(ink.pendingScroll ? { pendingScroll: true } : {}),
  };
}

export function restoreInkArchive(
  state: RunState,
  sys: Systems,
  raw: unknown,
): void {
  if (!isRecord(raw)) return;
  const { widthTiles, heightTiles, tileSize } = sys.world;
  const ink = getInkState(state);
  const { stage, seal, scars, maxHpPenalty } = raw;
  if (
    typeof stage === "number" &&
    Number.isInteger(stage) &&
    stage >= 0 &&
    stage <= 4
  ) {
    ink.stage = stage as InkStage;
    ink.prevStage = ink.stage;
  }
  if (isRecord(seal) && seal.active === true) {
    const { tx, ty } = seal;
    if (
      typeof tx === "number" &&
      typeof ty === "number" &&
      Number.isInteger(tx) &&
      Number.isInteger(ty) &&
      tx >= 0 &&
      tx < widthTiles &&
      ty >= 0 &&
      ty < heightTiles
    ) {
      ink.seal = {
        tx,
        ty,
        x: (tx + 0.5) * tileSize,
        y: (ty + 0.5) * tileSize,
        radiusTiles: INK_LIMITS.sealRadiusTiles,
        active: true,
      };
    }
  }
  if (Array.isArray(scars)) {
    for (const key of scars) {
      if (typeof key !== "string" || !/^\d+,\d+$/.test(key)) continue;
      const [tx, ty] = key.split(",").map(Number);
      if (tx < widthTiles && ty < heightTiles)
        ink.scarMask.add(scarKey(tx, ty));
    }
  }
  if (
    typeof maxHpPenalty === "number" &&
    Number.isSafeInteger(maxHpPenalty) &&
    maxHpPenalty >= 0
  )
    ink.maxHpPenalty = maxHpPenalty;
  if (ink.maxHpPenalty > 0) {
    const base = heroMaxHp(sys.data, state.inventory, state.heroId);
    state.hero.hp = Math.min(state.hero.hp, inkAdjustedMaxHp(state, base));
  }
  ink.inverted = raw.inverted === true && ink.stage === 4;
  ink.pendingScroll = raw.pendingScroll === true && ink.stage === 4;
  if (ink.stage === 4) {
    const tx = Math.floor(state.hero.x / tileSize);
    const ty = Math.floor(state.hero.y / tileSize);
    ink.heroPolarity = sampleInkPolarity(state, sys, tx, ty).polarity;
  }
}
