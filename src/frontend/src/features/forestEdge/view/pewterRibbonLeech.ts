import art from "@/data/forestPewterRibbonLeech.json";
import type { ForestState } from "../sim/state";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [cx, cy] = center(art.cell);
const poses = art.frames.map((rows) =>
  compileIndexedPose(rows, art.palette, cx - 4, cy - 1),
);

export function drawPewterRibbonLeech(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (
    state.night ||
    state.minute < art.fromMinute ||
    state.minute >= art.untilMinute
  )
    return;
  const phase = Math.floor(tick * 3) % 6;
  const pose =
    phase === 2 || phase === 5 ? 2 : phase === 1 || phase === 4 ? 1 : 0;
  for (const pixel of poses[pose]) rect(pixel.color, pixel.x, pixel.y, 1);
}
