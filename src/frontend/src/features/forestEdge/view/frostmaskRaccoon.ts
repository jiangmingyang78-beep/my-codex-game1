import art from "@/data/forestFrostmaskRaccoon.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const [from, until] = art.activeMinutes;
const poses = art.poses.map((rows) => compileIndexedPose(rows, art.palette));

export function drawFrostmaskRaccoon(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night || state.minute < from || state.minute >= until) return;
  if (distance(state.player, art.cell) <= 3) return;
  const phase = Math.floor(tick * 4) % 8;
  const stride = Number(phase >= 4);
  for (const { x: dx, y: dy, color } of poses[Number(phase >= 3 && phase <= 5)])
    rect(color, x - 8 + dx + stride, y - 7 + dy, 1);
}
