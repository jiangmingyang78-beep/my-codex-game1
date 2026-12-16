import art from "@/data/forestInkwakeLoon.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { waterDay } from "../sim/waterState";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const [from, until] = art.activeMinutes;
const poses = art.poses.map((rows) =>
  compileIndexedPose(rows, art.palette, x - 8, y - 5),
);

export function drawInkwakeLoon(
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

  // Reduced motion supplies tick zero, a loon resting at the surface.
  const phase = Math.floor(tick * 8) % 48;
  if (phase >= 26 && phase < 35) {
    const spread = Math.floor((phase - 26) / 3);
    rect("#7ba4ac", x - 2 - spread, y + 3, 2);
    rect("#7ba4ac", x + 2 + spread, y + 3, 2);
    return;
  }
  const drift = phase >= 35 ? Math.floor((48 - phase) / 3) : 0;
  const pose = poses[Number(phase >= 20 && phase < 26)];
  for (const pixel of pose) rect(pixel.color, pixel.x + drift, pixel.y, 1);
}
