import art from "@/data/forestRimewhiskMarmot.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const poses = art.frames.map((rows) =>
  compileIndexedPose(rows, art.palette, x - 6, y - 6),
);

export function drawRimewhiskMarmot(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (
    state.night ||
    state.minute < art.fromMinute ||
    state.minute >= art.untilMinute ||
    distance(state.player, art.cell) <= 3
  )
    return;
  const pause = tick % 3.5;
  const watch = pause >= 1.5 && pause < 2.6;
  for (const pixel of poses[watch ? 1 : 0])
    rect(pixel.color, pixel.x, pixel.y, 1);
}
