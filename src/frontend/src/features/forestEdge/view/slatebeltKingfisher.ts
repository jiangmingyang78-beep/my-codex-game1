import art from "@/data/forestSlatebeltKingfisher.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { waterDay } from "../sim/waterState";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.perch);
const [from, until] = art.activeMinutes;
const poses = art.poses.map((rows) => compileIndexedPose(rows, art.palette));

export function drawSlatebeltKingfisher(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (
    state.night ||
    state.minute < from ||
    state.minute >= until ||
    !art.waterDays.includes(waterDay(state.day)) ||
    distance(state.player, art.perch) <= 3
  )
    return;
  const phase = Math.floor(tick * 4) % 12;
  rect("#6a6252", x + 2, y - 11, 8);
  for (const { x: dx, y: dy, color } of poses[
    Number(phase === 5 || phase === 6)
  ])
    rect(color, x + 2 + dx, y - 20 + dy, 1);
}
