import art from "@/data/forestTidemantleAlderfly.json";
import type { ForestState } from "../sim/state";
import { waterDay } from "../sim/waterState";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [bankX, bankY] = art.bank;
const [opens, closes] = art.activeMinutes;
const [x, y] = center({ x: bankX, y: bankY });
const poses = art.frames.map((rows) => compileIndexedPose(rows, art.palette));

export function drawTidemantleAlderfly(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (
    state.night ||
    state.minute < opens ||
    state.minute >= closes ||
    !art.tideDays.includes(waterDay(state.day)) ||
    Math.abs(state.player.x - bankX) + Math.abs(state.player.y - bankY) <= 2
  )
    return;
  // The alderfly stays on one reed and briefly opens both smoky wings.
  const phase = tick % 4;
  const open = phase >= 1.2 && phase < 2;
  for (const { x: dx, y: dy, color } of poses[Number(open)])
    rect(color, x - 6 + dx, y - 10 + dy, 1);
}
