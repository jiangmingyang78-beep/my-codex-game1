import art from "@/data/forestSiltbrowWoodcock.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const [from, until] = art.activeMinutes;
const poses = art.poses.map((rows) => compileIndexedPose(rows, art.palette));

export function drawSiltbrowWoodcock(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (
    state.night ||
    state.minute < from ||
    state.minute >= until ||
    distance(state.player, art.cell) <= 2
  )
    return;
  const probing = Math.floor(tick * 5) % 12 >= 8;
  for (const { x: dx, y: dy, color } of poses[Number(probing)])
    rect(color, x - 6 + dx, y - 5 + dy, 1);
}
