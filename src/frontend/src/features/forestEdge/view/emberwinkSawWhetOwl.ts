import art from "@/data/forestEmberwinkSawWhetOwl.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.tree);
const [opens, closes] = art.activeMinutes;
const poses = art.poses.map((rows) =>
  compileIndexedPose(rows, art.palette, x, y - 17),
);

export function drawEmberwinkSawWhetOwl(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (
    state.minute < opens ||
    state.minute >= closes ||
    distance(state.player, art.tree) <= 2
  )
    return;

  const glance = Math.floor(tick * 8) % 40 >= 28;
  for (const pixel of poses[Number(glance)])
    rect(pixel.color, pixel.x, pixel.y, 1);
}
