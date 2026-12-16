import art from "@/data/forestIvorytailJunco.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const [from, until] = art.activeMinutes;
const poses = art.poses.map((rows) => compileIndexedPose(rows, art.palette));

export function drawIvorytailJunco(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night || state.minute < from || state.minute >= until) return;
  if (distance(state.player, art.cell) <= 3) return;
  const phase = Math.floor(tick * 6) % 12;
  const reach = phase === 3 || phase === 7;
  const hop = Number(phase === 6 || phase === 7);
  for (const { x: dx, y: dy, color } of poses[Number(reach)])
    rect(color, x - 6 + dx + hop, y - 8 + dy - hop, 1);
}
