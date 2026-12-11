import type { SimFeatureManifest } from "@/core/features/featureRegistry";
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
import { inkCounter } from "./sim/inkCounter";
import { inkBlocksDamage, inkTags, modifyInkAttribute } from "./sim/inkEffects";
import { dispatchInkAction } from "./sim/inkGridBake";
import { getInkState } from "./sim/inkPolarity";
import { inkResonance } from "./sim/inkResonance";
import { harvestInkRift, inkRiftAvailable } from "./sim/inkRift";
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
  tick: tickInkWorld,
  serializeSlice: inkArchive,
  deserializeSlice: restoreInkArchive,
  modify: modifyInkAttribute,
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
