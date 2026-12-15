import art from "@/data/forestAshmossJumpingSlug.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const [from, until] = art.activeMinutes;
const poses = art.poses.map((rows) => compileIndexedPose(rows, art.palette));

export function drawAshmossJumpingSlug(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night || state.minute < from || state.minute >= until) return;
  const range = distance(state.player, art.cell);
  if (range <= 2) return;
  const curled = range <= 4 && Math.floor(tick * 4) % 10 >= 6;
  for (const { x: dx, y: dy, color } of poses[Number(curled)])
    rect(color, x - 4 + dx, y + dy, 1);
}
