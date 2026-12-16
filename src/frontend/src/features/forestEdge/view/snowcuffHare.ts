import art from "@/data/forestSnowcuffHare.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const [opens, closes] = art.activeMinutes;
const poses = art.poses.map((rows) =>
  compileIndexedPose(rows, art.palette, x - 8, y - 11),
);

export function drawSnowcuffHare(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (
    state.minute < opens ||
    state.minute >= closes ||
    distance(state.player, art.cell) <= 3
  )
    return;

  const phase = Math.floor(tick * 8) % 48;
  const nearPine = phase >= 20 && phase < 40;
  const nibbling = nearPine && phase >= 26;
  for (const pixel of poses[Number(nibbling)])
    rect(pixel.color, pixel.x + (nearPine ? 3 : 0), pixel.y, 1);
}
