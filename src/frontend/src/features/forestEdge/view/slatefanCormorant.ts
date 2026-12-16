import art from "@/data/forestSlatefanCormorant.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { waterDay } from "../sim/waterState";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const [opens, closes] = art.activeMinutes;
const poses = art.poses.map((rows) =>
  compileIndexedPose(rows, art.palette, x - 9, y - 18),
);

export function drawSlatefanCormorant(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (
    state.night ||
    state.minute < opens ||
    state.minute >= closes ||
    !art.waterDays.includes(waterDay(state.day)) ||
    distance(state.player, art.cell) <= 2
  )
    return;

  // Hold the wings open to dry; reduced motion shows the folded pose.
  const spread = Math.floor(tick * 8) % 48 >= 19;
  for (const pixel of poses[Number(spread)])
    rect(pixel.color, pixel.x, pixel.y, 1);
}
