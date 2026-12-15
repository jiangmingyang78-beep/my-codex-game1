import type { ForestState } from "../sim/state";
import { drawAlderlightGlowWorm } from "./alderlightGlowWorm";
import { drawEmberwinkSawWhetOwl } from "./emberwinkSawWhetOwl";
import { drawGlintfoldFlyingSquirrel } from "./glintfoldFlyingSquirrel";
import type { makeRect } from "./pixelArt";
import { drawSiltToeWaterBat } from "./siltToeWaterBat";
import { drawSnowcuffHare } from "./snowcuffHare";

export function drawNocturnalWildlife(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  drawGlintfoldFlyingSquirrel(rect, state, tick);
  drawAlderlightGlowWorm(rect, state, tick);
  drawSiltToeWaterBat(rect, state, tick);
  drawEmberwinkSawWhetOwl(rect, state, tick);
  drawSnowcuffHare(rect, state, tick);
}
