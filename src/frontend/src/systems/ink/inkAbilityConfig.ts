import inkAbility from "@/data/inkAbility.json";
import { TILE } from "../world/worldTypes";

export type InkStage = 0 | 1 | 2 | 3 | 4;
export type InkPolarity = "PAPER_WHITE" | "INK_BLACK";
export type InkActionKey =
  | "step_stage"
  | "revert_color"
  | "toggle_seal"
  | "reshape"
  | "reshape_invert";

export interface InkStageSpec {
  readonly name: string;
  readonly moveMult: number;
  readonly hungerDrainMult: number;
  readonly torchDrainMult: number;
  readonly hpDrainPerSec: number;
  readonly fireSpreadMult: number;
  readonly lowpassHz: number;
  readonly regenBlocked: boolean;
  readonly waterFrozen: boolean;
  readonly heatSenseMult: number;
  readonly coldFire: boolean;
  readonly burnImmune: boolean;
  readonly resistanceZero: boolean;
}

export const INK_STAGES: Readonly<Record<InkStage, InkStageSpec>> =
  inkAbility.stages;
/** Seal radius is in tiles and controls both soul-drain shelter and the protected bake footprint. */
export const INK_LIMITS = inkAbility.limits;

export const TILE_BASE_LUMA: Readonly<Partial<Record<number, number>>> =
  Object.fromEntries(
    Object.entries(inkAbility.tileBaseLuma).map(([tile, luma]) => [
      TILE[tile as keyof typeof TILE],
      luma,
    ]),
  );
