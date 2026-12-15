import art from "@/data/forestRimecrestSkunk.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const [from, until] = art.activeMinutes;
const poses = art.poses.map((rows) => compileIndexedPose(rows, art.palette));

export function drawRimecrestSkunk(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night || state.minute < from || state.minute >= until) return;
  const range = distance(state.player, art.cell);
  if (range <= 2) return;
  const watching = range <= 4;
  const step = watching ? 0 : Math.floor(tick * 3) % 2;
  for (const { x: dx, y: dy, color } of poses[Number(watching)])
    rect(color, x - 7 + dx + step, y - 7 + dy, 1);
}
