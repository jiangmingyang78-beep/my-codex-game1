import art from "@/data/forestMosswakeRiverOtter.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { waterDay } from "../sim/waterState";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const [from, until] = art.activeMinutes;
const poses = art.poses.map((rows) => compileIndexedPose(rows, art.palette));
export function drawMosswakeRiverOtter(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (
    state.night ||
    state.minute < from ||
    state.minute >= until ||
    !art.waterDays.includes(waterDay(state.day)) ||
    distance(state.player, art.cell) <= 2
  )
    return;
  const extended = Math.floor(tick * 4) % 10 >= 6;
  const dip = extended ? 1 : 0;
  rect("#75a19a", x - 11, y + 3 + dip, extended ? 8 : 6);
  for (const { x: dx, y: dy, color } of poses[Number(extended)])
    rect(color, x - 9 + dx, y - 6 + dip + dy, 1);
}
