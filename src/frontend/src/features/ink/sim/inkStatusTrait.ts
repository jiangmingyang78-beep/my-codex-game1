import { type TraitWorld, defineTrait } from "@/core/ecs/traitWorld";
import type { RunState, Systems } from "@/core/types";
import {
  type CombatInkPolarity,
  type EnemyInkPolarity,
  INK_STAGES,
  type InkPolarity,
  type InkStage,
} from "./inkAbilityConfig";
import {
  getInkState,
  heroCombatPolarity,
  isInsideInkSeal,
} from "./inkPolarity";
import { canHarvestInkRift } from "./inkPolarity";
import { inkResonance } from "./inkResonance";
import { chargedInkRift } from "./inkRift";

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
  wet: boolean;
  brittle: boolean;
  riftCharged: boolean;
  combatPolarity: CombatInkPolarity | null;
  chainPolarity: EnemyInkPolarity | null;
  chainCount: number;
  chainLevel: number;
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
  wet: false,
  brittle: false,
  riftCharged: false,
  combatPolarity: null,
  chainPolarity: null,
  chainCount: 0,
  chainLevel: 0,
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
  const chain = ink.stage === 4 ? inkResonance(state) : undefined;
  draft.combatPolarity = heroCombatPolarity(state, sys);
  draft.chainPolarity = chain?.chainPolarity ?? null;
  draft.chainCount = chain?.chainCount ?? 0;
  draft.chainLevel = chain?.chainLevel ?? 0;
  draft.wet = (state.hero.chemistryStatus?.wet ?? 0) > 0;
  draft.brittle = (state.hero.chemistryStatus?.brittle ?? 0) > 0;
  draft.riftCharged = chargedInkRift(state, sys);
  draft.riftAvailable = draft.riftCharged || canHarvestInkRift(state, sys);
  world.commit(entity, InkStatusTrait);
}
