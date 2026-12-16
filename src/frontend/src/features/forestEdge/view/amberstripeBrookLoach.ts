import art from "@/data/forestAmberstripeBrookLoach.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const [from, until] = art.activeMinutes;
const frames = art.poses.map((rows) => compileIndexedPose(rows, art.palette));

export function drawAmberstripeBrookLoach(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night || state.minute < from || state.minute >= until) return;
  if (distance(state.player, art.cell) <= 2) return;
  const phase = Math.floor(tick * 5) % 8;
  const glide = phase < 4 ? phase : 8 - phase;
  for (const { x: dx, y: dy, color } of frames[phase % 2])
    rect(color, x - 7 + dx + glide, y - 2 + dy, 1);
}
