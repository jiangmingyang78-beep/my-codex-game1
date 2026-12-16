import art from "@/data/forestRussetTipSawfly.json";
import { type ForestState, belt } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.pine);
const [start, end] = art.activeMinutes;
const pineIndex = belt.findIndex((cell) => distance(cell, art.pine) === 0);
const poses = art.frames.map((rows) => compileIndexedPose(rows, art.palette));

export function drawRussetTipSawflies(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (
    state.night ||
    state.minute < start ||
    state.minute >= end ||
    state.cuts[pineIndex]
  )
    return;

  // The three larvae lift their head and tail together when approached.
  // Reduced-motion draws tick zero and uses the resting pose throughout.
  const alert = tick > 0 && distance(state.player, art.pine) <= art.alertRange;
  const beat = Math.floor(tick * 2);
  for (const [index, [dx, dy]] of art.branch.entries()) {
    const pose = poses[alert ? 3 : tick ? (beat + index) % 3 : 0];
    for (const pixel of pose)
      rect(pixel.color, x + dx + pixel.x, y + dy + pixel.y, 1);
  }
}
