import type { InferCheck } from "@/core/schemaChecks";
import inkAbility from "@/data/inkAbility.json";
import { TILE } from "../../../systems/world/worldTypes";
import type { inkStageSchema } from "./inkSchema";

export type InkStage = 0 | 1 | 2 | 3 | 4;
export type InkPolarity = "PAPER_WHITE" | "INK_BLACK";
export type InkActionKey =
  | "step_stage"
  | "revert_color"
  | "toggle_seal"
  | "reshape"
  | "reshape_invert";

export type InkStageSpec = Readonly<InferCheck<typeof inkStageSchema>>;

export const INK_STAGES: Readonly<Record<InkStage, InkStageSpec>> =
  inkAbility.stages;
/** Seal radius is in tiles and controls both soul-drain shelter and the protected bake footprint. */
export const INK_LIMITS = inkAbility.limits;
export const INK_GESTURE = inkAbility.gesture;
export const INK_RESONANCE = inkAbility.resonance;
export type EnemyInkPolarity = "white" | "black";
export type CombatInkPolarity = EnemyInkPolarity | "neutral";

export const TILE_BASE_LUMA: Readonly<Partial<Record<number, number>>> =
  Object.fromEntries(
    Object.entries(inkAbility.tileBaseLuma).map(([tile, luma]) => [
      TILE[tile as keyof typeof TILE],
      luma,
    ]),
  );
