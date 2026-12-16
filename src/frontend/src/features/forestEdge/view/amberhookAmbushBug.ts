import art from "@/data/forestAmberhookAmbushBug.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const [from, until] = art.activeMinutes;
const poses = art.poses.map((rows) => compileIndexedPose(rows, art.palette));

export function drawAmberhookAmbushBug(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night || state.minute < from || state.minute >= until) return;
  rect("#6a744a", x, y + 2, 1, 4);
  rect("#d4c187", x - 4, y + 1, 9, 2);
  if (distance(state.player, art.cell) <= 2) return;
  const phase = Math.floor(tick * 4) % 12;
  if (phase >= 5 && phase < 8) rect("#51434e", x + 9 - phase, y - 2, 1);
  for (const { x: dx, y: dy, color } of poses[
    Number(phase === 8 || phase === 9)
  ])
    rect(color, x - 4 + dx, y - 4 + dy, 1);
}
