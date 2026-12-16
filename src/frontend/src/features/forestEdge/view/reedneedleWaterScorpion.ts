import art from "@/data/forestReedneedleWaterScorpion.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { waterDay } from "../sim/waterState";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const [from, until] = art.activeMinutes;
const poses = art.poses.map((rows) =>
  compileIndexedPose(rows, art.palette, x - 6, y - 6),
);

export function drawReedneedleWaterScorpion(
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
  rect("#65755a", x + 5, y + 1, 1, 7);
  rect("#65755a", x + 4, y + 4, 3);
  if (distance(state.player, art.cell) <= 2) return;
  const phase = Math.floor(tick * 4) % 12;
  for (const dot of poses[Number(phase === 4 || phase === 5)])
    rect(dot.color, dot.x, dot.y, 1);
  if (phase === 6) {
    rect("#6c9291", x - 3, y - 7, 2);
    rect("#6c9291", x + 2, y - 7, 2);
  }
}
