import art from "@/data/forestBerrybreastPurpleFinch.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const [from, until] = art.activeMinutes;
const poses = art.poses.map((rows) => compileIndexedPose(rows, art.palette));

export function drawBerrybreastPurpleFinch(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night || state.minute < from || state.minute >= until) return;
  if (distance(state.player, art.cell) <= 2) return;
  const phase = Math.floor(tick * 4) % 10;
  const reaching = phase === 3 || phase === 4;
  for (const { x: dx, y: dy, color } of poses[Number(reaching)])
    rect(color, x - 5 + dx, y - 9 + dy, 1);
}
