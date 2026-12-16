import art from "@/data/forestEmberbibStickleback.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { waterDay } from "../sim/waterState";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const [from, until] = art.activeMinutes;
const poses = art.poses.map((rows) =>
  compileIndexedPose(rows, art.palette, x - 6, y - 4),
);

export function drawEmberbibStickleback(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (
    state.night ||
    state.minute < from ||
    state.minute >= until ||
    !art.waterDays.includes(waterDay(state.day))
  )
    return;

  rect("#4c604f", x + 3, y + 3, 7);
  rect("#937e53", x + 5, y + 2, 4);
  if (distance(state.player, art.cell) <= 2) return;

  const phase = Math.floor(tick * 6) % 12;
  const fanning = phase >= 4 && phase < 9 && phase % 2 === 0;
  for (const pixel of poses[Number(fanning)])
    rect(pixel.color, pixel.x, pixel.y, 1);
}
