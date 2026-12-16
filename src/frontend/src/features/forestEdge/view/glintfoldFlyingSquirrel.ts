import art from "@/data/forestGlintfoldFlyingSquirrel.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [startX, startY] = center(art.launch);
const [endX, endY] = center(art.land);
const [from, until] = art.activeMinutes;
const poses = art.poses.map((rows) => compileIndexedPose(rows, art.palette));

export function drawGlintfoldFlyingSquirrel(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (!state.night || state.minute < from || state.minute >= until) return;
  if (
    distance(state.player, art.launch) <= 2 ||
    distance(state.player, art.land) <= 2
  )
    return;
  const phase = Math.floor(tick * 4) % 36;
  if (phase >= 28) return;
  const flying = phase >= 12 && phase < 20;
  const point = Math.max(0, Math.min(1, (phase - 11) / 8));
  const x = startX + (endX - startX) * point;
  const y = startY + (endY - startY) * point;
  for (const { x: dx, y: dy, color } of poses[Number(flying)])
    rect(color, x - 6 + dx, y - 20 + dy, 1);
}
