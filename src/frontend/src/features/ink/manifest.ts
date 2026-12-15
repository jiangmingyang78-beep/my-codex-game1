import { chemistryCue } from "@/core/chemistryCue";
import { chemistryRules } from "@/core/elementAttributes";
import type { SimFeatureManifest } from "@/core/features/featureRegistry";
import { isInkGestureCommand } from "@/core/inkGestureCommand";
import type inkAbility from "@/data/inkAbility.json";
import { TILE } from "@/systems/world/worldTypes";
import {
  INK_GESTURE,
  INK_RESONANCE,
  INK_STAGES,
  type InkActionKey,
  TILE_BASE_LUMA,
} from "./sim/inkAbilityConfig";
import { inkArchive, restoreInkArchive } from "./sim/inkArchive";
import { releaseInkBursts } from "./sim/inkBurst";
import {
  absorbInkHit,
  inkBreakPolarity,
  inkCounter,
  recordInkChain,
} from "./sim/inkCounter";
import { INK_CUE, inkCue } from "./sim/inkCues";
import { inkBlocksDamage, inkTags, modifyInkAttribute } from "./sim/inkEffects";
import { castInkGesture } from "./sim/inkGestureCast";
import { dispatchInkAction } from "./sim/inkGridBake";
import {
  getInkState,
  heroCombatPolarity,
  isInsideInkSeal,
} from "./sim/inkPolarity";
import { enemyInkPolarity, inkResonance } from "./sim/inkResonance";
import {
  chargeInkRift,
  chargedInkRift,
  harvestInkRift,
  inkRiftAvailable,
} from "./sim/inkRift";
import { validateInkAbility } from "./sim/inkSchema";
import { publishInkStatus } from "./sim/inkStatusTrait";
import { tickInkWorld } from "./sim/inkWorldSim";

const actions = [
  "step_stage",
  "revert_color",
  "toggle_seal",
  "reshape",
  "reshape_invert",
] as const satisfies readonly InkActionKey[];
export const inkFeature: SimFeatureManifest = {
  id: "ink",
  actions,
  initState: getInkState,
  handleCommand: (state, sys, action, events, damage) =>
    dispatchInkAction(state, sys, action as InkActionKey, events, damage),
  commands: {
    INK_GESTURE_CAST: (state, sys, command, events) =>
      isInkGestureCommand(command) &&
      castInkGesture(state, sys, command, events),
  },
  enemyPolarity: enemyInkPolarity,
  releaseBursts: releaseInkBursts,
  absorbHit(state, sys, polarity, events, phase) {
    const early = phase === "beforeEvasion";
    if (
      early &&
      !(getInkState(state).stage === 4 && inkResonance(state).invertSec > 0)
    )
      return;
    return absorbInkHit(state, sys, polarity, 1, events, early);
  },
  priorityInteract: (state, sys) =>
    chargedInkRift(state, sys) ? harvestInkRift(state, sys) : null,
  chemistryField(state) {
    const { stage, seal, spellSeal } = getInkState(state);
    return {
      stage,
      protected: (tx, ty) =>
        !!(seal || spellSeal) && isInsideInkSeal(state, tx, ty),
    };
  },
  tick: tickInkWorld,
  serializeSlice: inkArchive,
  deserializeSlice: restoreInkArchive,
  modify(state, attribute, base, sys, tx, ty) {
    if (attribute === "chemistryStage") return getInkState(state).stage;
    if (attribute === "blocksPulse" && tx !== undefined && ty !== undefined)
      return Number(isInsideInkSeal(state, tx, ty));
    return modifyInkAttribute(state, attribute, base, sys, tx, ty);
  },
  onBeforeDamage(state, sys, source, events) {
    if (source.kind === "crystal") {
      chargeInkRift(state, chemistryRules.crystalRiftCharge);
      if (!source.melee) return;
      const polarity = inkBreakPolarity(
        heroCombatPolarity(state, sys),
        chemistryRules.crystalPolarity as "black" | "white",
      );
      if (polarity) {
        chemistryCue(
          events,
          "polarity_shatter",
          source.x,
          source.y,
          source.stage,
        );
        recordInkChain(state, polarity, events);
      }
      return;
    }
    const { enemy, origin } = source;
    const polarity = inkBreakPolarity(
      heroCombatPolarity(state, sys),
      enemyInkPolarity(state, sys, enemy),
    );
    if (!polarity) return;
    inkCue(events, INK_CUE.polarityBreak, enemy.x, enemy.y, {
      polarity,
      dx: enemy.x - origin.x,
      dy: enemy.y - origin.y,
    });
    return {
      damageMultiplier: INK_RESONANCE.breakDamageMultiplier,
      knockbackMultiplier: INK_RESONANCE.breakKnockbackMultiplier,
      recordChain: () => recordInkChain(state, polarity, events),
    };
  },
  onLootRoll: (state) =>
    getInkState(state).stage === 4
      ? inkResonance(state).chainLevel * INK_RESONANCE.chainLootBonusPerLevel
      : 0,
  damageCauses: ["ink_drain", "ink_backlash", "frost_spikes"],
  blocksDamage: inkBlocksDamage,
  canInteract: inkRiftAvailable,
  interact: harvestInkRift,
  onRiposte: inkCounter,
  hasTag: (state, tag, sys) => inkTags(state, sys).has(tag),
  publishTraits: publishInkStatus,
  digest(state) {
    const ink = getInkState(state);
    const resonance = ink.stage === 4 ? inkResonance(state) : undefined;
    const values: (string | number | boolean | null)[] = [
      ink.stage,
      ink.heroPolarity,
      ink.inverted,
      ink.maxHpPenalty,
      ink.scarMask.size,
      ink.backlashSec,
    ];
    if (ink.spellSeal || ink.sealBoostSec)
      values.push(
        ink.spellSeal?.tx ?? null,
        ink.spellSeal?.ty ?? null,
        ink.spellSeal?.remaining ?? 0,
        ink.sealBoostSec ?? 0,
      );
    if (
      resonance &&
      (resonance.chainPolarity || resonance.riftCharge || resonance.invertSec)
    )
      return [
        ...values,
        resonance.chainPolarity,
        resonance.chainCount,
        resonance.chainLevel,
        resonance.chainDecayTimer,
        resonance.riftCharge,
        resonance.paperGraceSec,
        resonance.invertSec,
        resonance.heldHpPenalty,
      ];
    return values;
  },
  registerData: () => ({
    "inkAbility.json": {
      check: validateInkAbility,
      publish: import.meta.env.DEV
        ? (value) => {
            const next = value as typeof inkAbility;
            Object.assign(INK_STAGES, next.stages);
            Object.assign(INK_RESONANCE, next.resonance);
            Object.assign(INK_GESTURE, next.gesture);
            const luma = TILE_BASE_LUMA as Partial<Record<number, number>>;
            for (const key of Object.keys(luma)) delete luma[Number(key)];
            for (const [key, value] of Object.entries(next.tileBaseLuma))
              luma[TILE[key as keyof typeof TILE]] = value;
          }
        : undefined,
    },
  }),
};
