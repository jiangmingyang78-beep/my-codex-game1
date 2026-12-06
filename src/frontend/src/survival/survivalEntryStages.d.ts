import type { CampCell } from "./inputGameControls.js";
import type { SurvivalRunContext } from "./survivalRunContext";

export type SurvivalEntrySurface = {
  canvas: HTMLCanvasElement;
  survivalCamp: CampCell;
};

export type SurvivalEntryAssembly = Omit<
  SurvivalRunContext,
  keyof SurvivalEntrySurface | "canReachCell"
>;

export type SurvivalEntryWithSurface = SurvivalEntryAssembly &
  SurvivalEntrySurface;
