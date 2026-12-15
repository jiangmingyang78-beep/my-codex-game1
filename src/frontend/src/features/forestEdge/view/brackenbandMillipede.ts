import art from "@/data/forestBrackenbandMillipede.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const [from, until] = art.activeMinutes;
const poses = art.poses.map((rows) => compileIndexedPose(rows, art.palette));

export function drawBrackenbandMillipede(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night || state.minute < from || state.minute >= until) return;
  if (distance(state.player, art.cell) <= 2) return;
  const phase = Math.floor(tick * 4) % 12;
  for (const { x: dx, y: dy, color } of poses[Number(phase >= 4 && phase <= 8)])
    rect(color, x - 5 + dx, y + 3 + dy, 1);
}
