import { type TraitWorld, defineTrait } from "@/core/ecs/traitWorld";
import type { RunState, Systems } from "@/core/types";
import {
  INK_STAGES,
  type InkPolarity,
  type InkStage,
} from "./inkAbilityConfig";
import { canHarvestInkRift, getInkState, isInsideInkSeal } from "./inkPolarity";

export interface InkHudState {
  stage: InkStage;
  name: string;
  polarity: InkPolarity | null;
  sealActive: boolean;
  sealInside: boolean;
  shiftReady: boolean;
  reshapeCooldownSec: number;
  erosionSec: number;
  backlashSec: number;
  maxHpPenalty: number;
  scarCount: number;
  riftAvailable: boolean;
}

export const InkStatusTrait = defineTrait<InkHudState>(() => ({
  stage: 0,
  name: "",
  polarity: null,
  sealActive: false,
  sealInside: false,
  shiftReady: true,
  reshapeCooldownSec: 0,
  erosionSec: 0,
  backlashSec: 0,
  maxHpPenalty: 0,
  scarCount: 0,
  riftAvailable: false,
}));

export function publishInkStatus(
  state: RunState,
  sys: Systems,
  world: TraitWorld,
  entity: number,
): void {
  const ink = getInkState(state);
  const draft = world.draft(entity, InkStatusTrait);
  draft.stage = ink.stage;
  draft.name = INK_STAGES[ink.stage].name;
  draft.polarity = ink.stage === 4 ? ink.heroPolarity : null;
  draft.sealActive = ink.seal?.active === true;
  draft.shiftReady = ink.stage < 4 && ink.stageCooldownSec === 0;
  const { tileSize } = sys.world;
  draft.sealInside = isInsideInkSeal(
    state,
    Math.floor(state.hero.x / tileSize),
    Math.floor(state.hero.y / tileSize),
  );
  draft.reshapeCooldownSec = Math.ceil(ink.reshapeCooldownSec);
  draft.erosionSec = Math.ceil(ink.erosionSec);
  draft.backlashSec =
    ink.backlashSec > 0
      ? Math.max(0.001, Number(ink.backlashSec.toFixed(1)))
      : 0;
  draft.maxHpPenalty = ink.maxHpPenalty;
  draft.scarCount = ink.scarMask.size;
  draft.riftAvailable = canHarvestInkRift(state, sys);
  world.commit(entity, InkStatusTrait);
}
