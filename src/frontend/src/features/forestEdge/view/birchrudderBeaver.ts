import art from "@/data/forestBirchrudderBeaver.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const [from, until] = art.activeMinutes;
const drift = [0, 1, 2, 2, 1, 0, -1, -2, -2, -1];
const pixels = compileIndexedPose(art.sprite, art.palette);

export function drawBirchrudderBeaver(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night || state.minute < from || state.minute >= until) return;
  const phase = Math.floor(tick * 5) % drift.length;
  if (distance(state.player, art.cell) <= 3) {
    const spread = Math.abs(drift[phase]);
    rect("#91b6ac", x - 3 - spread, y + 2, 5 + spread * 2);
    if (spread) rect("#6e9694", x - 1 - spread, y + 4, 3 + spread * 2);
    return;
  }
  for (const { x: dx, y: dy, color } of pixels)
    rect(color, x - 8 + dx + drift[phase], y - 4 + dy, 1);
}
