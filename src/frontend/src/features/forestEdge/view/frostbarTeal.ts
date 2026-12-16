import art from "@/data/forestFrostbarTeal.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { waterDay } from "../sim/waterState";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const perch = { x: art.tile[0], y: art.tile[1] };
const [x, y] = center(perch);
const [from, until] = art.activeMinutes;
const frames = art.frames.map((rows) => compileIndexedPose(rows, art.palette));

export function drawFrostbarTeal(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (
    state.night ||
    state.minute < from ||
    state.minute >= until ||
    !art.tideDays.includes(waterDay(state.day)) ||
    distance(state.player, perch) <= 3
  )
    return;

  // Shallow feeding: the tail tilts up as the head goes below the surface.
  // The initial flat pose remains in use when reduced motion fixes tick to 0.
  const phase = tick % 6;
  const dipping = phase >= 2.5 && phase < 4;
  const drift = Math.floor(Math.min(phase, 6 - phase));
  for (const { x: dx, y: dy, color } of frames[Number(dipping)])
    rect(color, x - 7 + drift + dx, y - 5 + dy, 1);
}
