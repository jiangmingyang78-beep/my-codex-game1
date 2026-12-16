import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, type makeRect } from "./pixelArt";

const pine = { x: 24, y: 5 };
const [x, y] = center(pine);

export function drawBronzepitPineWeevil(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night || state.minute < 670 || state.minute >= 745) return;
  if (distance(state.player, pine) <= 2) return;
  const phase = Math.floor(tick * 4) % 6;
  const left = x - 6 + Math.min(phase, 6 - phase);
  const top = y - 4;
  rect("#352f36", left, top, 7, 4);
  rect("#795649", left + 1, top, 5, 3);
  rect("#352f36", left + 6, top + 2, 3, 1);
  rect("#d8a678", left + 3, top + 1, 1);
  rect("#d8a678", left + 5, top + 2, 1);
}
