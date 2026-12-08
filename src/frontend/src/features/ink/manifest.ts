import type { SimFeatureManifest } from "@/core/features/featureRegistry";
import type inkAbility from "@/data/inkAbility.json";
import { TILE } from "@/systems/world/worldTypes";
import {
  INK_STAGES,
  type InkActionKey,
  TILE_BASE_LUMA,
} from "./sim/inkAbilityConfig";
import { inkArchive, restoreInkArchive } from "./sim/inkArchive";
import { inkCounter } from "./sim/inkCounter";
import { inkBlocksDamage, inkTags, modifyInkAttribute } from "./sim/inkEffects";
import { dispatchInkAction } from "./sim/inkGridBake";
import { canHarvestInkRift, getInkState } from "./sim/inkPolarity";
import { harvestInkRift } from "./sim/inkRift";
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
  canInteract: canHarvestInkRift,
  interact: harvestInkRift,
  onRiposte: inkCounter,
  hasTag: (state, tag, sys) => inkTags(state, sys).has(tag),
  publishTraits: publishInkStatus,
  digest(state) {
    const ink = getInkState(state);
    return [
      ink.stage,
      ink.heroPolarity,
      ink.inverted,
      ink.maxHpPenalty,
      ink.scarMask.size,
      ink.backlashSec,
    ];
  },
  registerData: () => ({
    "inkAbility.json": {
      check: validateInkAbility,
      publish: import.meta.env.DEV
        ? (value) => {
            const next = value as typeof inkAbility;
            Object.assign(INK_STAGES, next.stages);
            const luma = TILE_BASE_LUMA as Partial<Record<number, number>>;
            for (const key of Object.keys(luma)) delete luma[Number(key)];
            for (const [key, value] of Object.entries(next.tileBaseLuma))
              luma[TILE[key as keyof typeof TILE]] = value;
          }
        : undefined,
    },
  }),
};
