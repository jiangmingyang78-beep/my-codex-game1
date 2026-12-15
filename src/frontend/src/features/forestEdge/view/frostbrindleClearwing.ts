import art from "@/data/forestFrostbrindleClearwing.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const [from, until] = art.activeMinutes;
const poses = art.poses.map((rows) => compileIndexedPose(rows, art.palette));

export function drawFrostbrindleClearwing(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night || state.minute < from || state.minute >= until) return;
  if (distance(state.player, art.cell) <= 2) return;
  const phase = Math.floor(tick * 8) % 4;
  const rise = Number(phase >= 2);
  for (const { x: dx, y: dy, color } of poses[phase % 2])
    rect(color, x - 6 + dx, y - 8 + dy - rise, 1);
}
