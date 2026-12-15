import art from "@/data/forestEmberrimPaintedTurtle.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { waterDay } from "../sim/waterState";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const [from, until] = art.activeMinutes;
const poses = art.poses.map((rows) => compileIndexedPose(rows, art.palette));

export function drawEmberrimPaintedTurtle(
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
  const step = Math.floor(tick * 4) % 14;
  rect(art.palette.K, x - 8, y + 1, 18, 2);
  for (const { x: dx, y: dy, color } of poses[Number(step >= 5 && step <= 7)])
    rect(color, x - 7 + dx, y - 5 + dy, 1);
}
